import { deleteDB } from 'idb'
import { today } from './dates'
import { dbName, openLocal, type DB, type Meta, type Op, type Rec } from './db'
import { buildModel, type Model } from './finance'
import { RemoteError, type Remote, type RestoreResult } from './remote'
import { ENTITIES, type Base, type Dataset, type Entity, type Tables } from './types'

export type SyncState = 'saved' | 'offline' | 'pending' | 'syncing' | 'error'
export interface Snapshot { ready: boolean; data: Dataset; model: Model; ops: Op[]; photosPending: number; meta: Meta; sync: SyncState; problem: 'auth' | 'server' | null; pendingIds: Set<string> }

const key = (e: string, id: string) => e + '|' + id
const emptyMeta: Meta = { cursor: 0, lastSync: null, pulledOnce: false }
export const uuid = () => crypto.randomUUID()

/**
 * Offline-first store. Every change is written to IndexedDB together with a queued operation in ONE
 * transaction, then sent in order. A queue entry is removed only in the same transaction that stores the
 * server's confirmation. Each entry has a unique operation id, so sending it twice has no effect.
 */
export class Store {
  private db!: DB
  private recs = new Map<string, Rec>()
  private ops: Op[] = []
  private meta: Meta = { ...emptyMeta }
  private photosPending = 0
  private listeners = new Set<() => void>()
  private snap!: Snapshot
  private running: Promise<void> | null = null
  private again = false
  private active = false
  private netDown = false
  private problem: 'auth' | 'server' | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private fails = 0
  private closed = false
  private ready = false
  private channel: BroadcastChannel | null = null
  private cleanup: (() => void)[] = []

  constructor(readonly uid: string, private remote: Remote, private env: { online: () => boolean; now: () => string } = { online: () => navigator.onLine, now: () => today() }) { this.rebuild() }

  async open(auto = true) {
    this.db = await openLocal(this.uid)
    await this.load()
    this.ready = true
    this.rebuild()
    if (typeof BroadcastChannel !== 'undefined' && auto) {
      this.channel = new BroadcastChannel('showroom-' + this.uid)
      this.channel.onmessage = () => { void this.load().then(() => this.rebuild()) }
    }
    if (auto) {
      const on = (t: EventTarget, e: string, f: () => void) => { t.addEventListener(e, f); this.cleanup.push(() => t.removeEventListener(e, f)) }
      on(window, 'online', () => { this.fails = 0; void this.sync() })
      on(window, 'offline', () => { this.netDown = true; this.rebuild() })
      on(document, 'visibilitychange', () => { if (document.visibilityState === 'visible') { this.rebuild(); void this.sync() } })
      void navigator.storage?.persist?.()
      void this.sync()
    }
  }
  async close(wipe = false) {
    this.closed = true
    clearTimeout(this.timer)
    this.cleanup.forEach(f => f())
    this.channel?.close()
    await this.running?.catch(() => {})
    this.db?.close()
    if (wipe) await deleteDB(dbName(this.uid))
  }

  // ------------------------------------------------------------- reading
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f) } }
  getSnapshot = () => this.snap
  private async load() {
    const [recs, ops, meta, photos] = await Promise.all([this.db.getAll('recs'), this.db.getAll('ops'), this.db.get('meta', 'meta'), this.db.getAll('photos')])
    this.recs = new Map(recs.map(r => [key(r.entity, r.id), r]))
    this.ops = ops
    this.meta = meta ?? { ...emptyMeta }
    this.photosPending = photos.filter(p => !p.uploaded).length
  }
  private rebuild() {
    const data: Dataset = { showrooms: [], investors: [], vehicles: [], investor_txns: [], collections: [], expenses: [] }
    for (const r of this.recs.values()) if (r.local) (data[r.entity] as Base[]).push(r.local)
    const bad = this.ops.some(o => o.state !== 'pending')
    const waiting = this.ops.length + this.photosPending
    const sync: SyncState = bad || this.problem ? 'error' : !this.env.online() || this.netDown ? 'offline' : this.active ? 'syncing' : waiting ? 'pending' : 'saved'
    this.snap = { ready: this.ready, data, model: buildModel(data, this.env.now()), ops: this.ops, photosPending: this.photosPending, meta: this.meta, sync, problem: this.problem, pendingIds: new Set(this.ops.map(o => o.id)) }
    this.listeners.forEach(f => f())
  }
  private changed() { this.rebuild(); this.channel?.postMessage(1) }

  // ------------------------------------------------------------- writing
  /** Saves several changes and photographs as one local transaction. */
  async mutate(changes: { entity: Entity; action?: 'upsert' | 'delete'; row: Partial<Base> & { id: string } }[], photos: { name: string; blob: Blob }[] = []) {
    const tx = this.db.transaction(['recs', 'ops', 'photos'], 'readwrite')
    const now = new Date().toISOString()
    for (const p of photos) await tx.objectStore('photos').put({ name: p.name, blob: p.blob, uploaded: false })
    for (const { entity, action = 'upsert', row } of changes) {
      const rec: Rec = (await tx.objectStore('recs').get([entity, row.id])) ?? { entity, id: row.id, local: null, server: null }
      const mine = (await tx.objectStore('ops').getAll()).filter(o => o.entity === entity && o.id === row.id)
      // A second press of the same button creates nothing new.
      if (rec.local && !rec.server && mine.length && (entity === 'collections' || entity === 'investor_txns') && action === 'upsert' && mine.every(o => o.state === 'pending')) continue
      const local = { created_at: now, version: 0, ...rec.local, ...row, deleted_at: action === 'delete' ? now : null } as Base
      const stuck = mine.find(o => o.state !== 'pending')
      if (action === 'delete' && !rec.server && stuck) { // never reached the server: just forget it
        for (const o of mine) await tx.objectStore('ops').delete(o.seq!)
        await tx.objectStore('recs').delete([entity, row.id])
        continue
      }
      await tx.objectStore('recs').put({ ...rec, local })
      // A refused entry was not applied, so its corrected version takes its place under a new operation id.
      if (stuck?.state === 'rejected') {
        for (const o of mine) if (o.seq !== stuck.seq) await tx.objectStore('ops').delete(o.seq!)
        await tx.objectStore('ops').put({ ...stuck, opId: uuid(), action, data: local, state: 'pending', code: undefined, tries: 0 })
      } else if (stuck) await tx.objectStore('ops').put({ ...stuck, action, data: local })
      else await tx.objectStore('ops').add({ opId: uuid(), entity, action, id: row.id, base: rec.server?.version ?? 0, data: local, state: 'pending', tries: 0, at: now })
    }
    await tx.done
    await this.load()
    this.changed()
    if (this.active) this.again = true
    void this.sync()
  }
  put<E extends Entity>(entity: E, row: Partial<Tables[E]> & { id: string }, photos?: { name: string; blob: Blob }[]) { return this.mutate([{ entity, row }], photos) }
  remove(entity: Entity, id: string) { return this.mutate([{ entity, action: 'delete', row: { id } }]) }

  // ------------------------------------------------------------- syncing
  sync(): Promise<void> {
    if (this.closed || !this.ready) return Promise.resolve()
    if (this.running) { this.again = true; return this.running }
    this.running = (async () => {
      do { this.again = false; await this.locked(() => this.cycle()) } while (this.again && !this.closed)
    })().catch(e => { console.error('sync', e); this.problem = 'server' }).finally(() => { this.running = null; this.active = false; if (!this.closed) { this.rebuild(); this.schedule() } })
      // A request that arrived in the last moment of this run still gets its own run.
      .then(() => { if (this.again && !this.closed) return this.sync() })
    return this.running
  }
  private locked(f: () => Promise<void>): Promise<void> { // one tab at a time
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
    return locks ? (locks.request('showroom-sync-' + this.uid, f) as Promise<void>) : f()
  }
  private schedule() {
    clearTimeout(this.timer)
    if (typeof window === 'undefined') return
    const waiting = this.ops.some(o => o.state === 'pending') || this.photosPending > 0
    const wait = this.fails ? Math.min(120, 5 * 2 ** Math.min(this.fails - 1, 5)) : waiting ? 15 : 120
    this.timer = setTimeout(() => void this.sync(), wait * 1000 * (0.9 + Math.random() * 0.2))
  }
  private async cycle() {
    if (!this.env.online()) { this.netDown = true; return }
    this.active = true; this.rebuild()
    await this.load()
    try {
      await this.pushPhotos()
      await this.pushOps()
      await this.pullAll()
      this.fails = 0; this.netDown = false; this.problem = null
    } catch (e) {
      const kind = e instanceof RemoteError ? e.kind : 'server'
      if (!(e instanceof RemoteError)) console.error('sync', e)
      this.fails++
      this.netDown = kind === 'network'
      this.problem = kind === 'network' ? null : kind
    }
  }
  private async pushPhotos() {
    for (const p of await this.db.getAll('photos')) {
      if (p.uploaded) continue
      await this.remote.uploadPhoto(p.name, p.blob)
      await this.db.put('photos', { ...p, uploaded: true })
      this.photosPending = Math.max(0, this.photosPending - 1)
    }
  }
  private async pushOps() {
    const done = new Set<number>()
    for (;;) {
      const all = await this.db.getAll('ops')
      // An entry waits while an earlier entry it depends on needs the user's attention.
      const blocked = new Set<string>(), blockedNew = new Set<string>()
      let next: Op | undefined
      for (const o of all) {
        const d = o.data as Base & { vehicle_id?: string; investor_id?: string }
        const dep = [d.vehicle_id, d.investor_id].some(x => x && blockedNew.has(x))
        if (o.state !== 'pending' || dep || blocked.has(o.id)) { blocked.add(o.id); if (o.base === 0) blockedNew.add(o.id); continue }
        if (!done.has(o.seq!)) { next = o; break }
      }
      if (!next) return
      const op = next
      done.add(op.seq!)
      const res = await this.remote.apply(op)
      const tx = this.db.transaction(['recs', 'ops'], 'readwrite')
      const ops = tx.objectStore('ops'), recs = tx.objectStore('recs')
      const cur = await ops.get(op.seq!)
      if (!cur || cur.opId !== op.opId) { await tx.done; continue } // replaced meanwhile
      if (res.status === 'applied') {
        await ops.delete(op.seq!)
        const later = (await ops.getAll()).filter(o => o.entity === op.entity && o.id === op.id)
        for (const o of later) await ops.put({ ...o, base: res.version! })
        const rec = await recs.get([op.entity, op.id])
        const row = res.row as Base
        if (rec) await recs.put({ ...rec, server: row, local: later.length ? rec.local : row })
      } else await ops.put({ ...cur, state: res.status, code: res.code, serverRow: res.row ?? null, tries: cur.tries + 1 })
      await tx.done
      await this.load()
      this.changed()
    }
  }
  private async pullAll(full = false) {
    const since = full ? 0 : this.meta.cursor
    const d = await this.remote.pull(since)
    const tx = this.db.transaction(['recs', 'ops', 'meta'], 'readwrite')
    const busy = new Set((await tx.objectStore('ops').getAll()).map(o => key(o.entity, o.id)))
    let cursor = since
    for (const entity of ENTITIES) for (const row of d[entity] as Base[]) {
      cursor = Math.max(cursor, row.rev ?? 0)
      const rec = await tx.objectStore('recs').get([entity, row.id])
      if (rec?.server && rec.server.version > row.version) continue
      await tx.objectStore('recs').put({ entity, id: row.id, server: row, local: busy.has(key(entity, row.id)) && rec ? rec.local : row })
    }
    this.meta = { cursor, lastSync: new Date().toISOString(), pulledOnce: true }
    await tx.objectStore('meta').put(this.meta, 'meta')
    await tx.done
    await this.load()
    this.changed()
    // The server calculates the same totals. A difference means this copy is stale, so fetch everything again.
    if (!full && !this.ops.length) {
      const s = await this.remote.summary(), m = buildModel(this.snap.data, this.env.now()).t
      const same = s.cash === m.cash && s.stock === m.stockValue && s.receivable === m.outstanding && s.profit === m.profit && s.investorCapital === m.investorCapital
      if (!same && !(await this.db.count('ops'))) await this.pullAll(true)
    }
  }

  // ------------------------------------------------- problems, visibly
  async retryOp(seq: number) {
    const o = await this.db.get('ops', seq)
    if (o && o.state === 'rejected') await this.db.put('ops', { ...o, opId: uuid(), state: 'pending', code: undefined })
    await this.load(); this.changed(); await this.sync()
  }
  async keepMine(seq: number) {
    const o = await this.db.get('ops', seq)
    if (o?.state === 'conflict' && o.serverRow && !o.serverRow.deleted_at)
      await this.db.put('ops', { ...o, opId: uuid(), base: o.serverRow.version, state: 'pending', serverRow: undefined })
    await this.load(); this.changed(); await this.sync()
  }
  /** Drops the user's unsent change (and entries that depend on a record that never existed on the server). */
  async discard(seq: number) {
    const tx = this.db.transaction(['recs', 'ops'], 'readwrite')
    const ops = tx.objectStore('ops'), recs = tx.objectStore('recs')
    const first = await ops.get(seq)
    if (first) {
      const all = await ops.getAll()
      const drop = [first.id]
      const rec = await recs.get([first.entity, first.id])
      const server = first.serverRow ?? rec?.server ?? null
      if (!server) for (const o of all) { const d = o.data as Base & { vehicle_id?: string; investor_id?: string }; if (d.vehicle_id === first.id || d.investor_id === first.id) drop.push(o.id) }
      for (const o of all) if (drop.includes(o.id)) {
        await ops.delete(o.seq!)
        const r = await recs.get([o.entity, o.id])
        const s = o.id === first.id ? server : r?.server ?? null
        if (s) await recs.put({ entity: o.entity, id: o.id, server: s, local: s }); else await recs.delete([o.entity, o.id])
      }
    }
    await tx.done
    await this.load(); this.changed(); await this.sync()
  }

  // -------------------------------------------------------- photographs
  async photo(name: string): Promise<Blob | null> {
    const p = await this.db.get('photos', name)
    if (p) return p.blob
    if (!this.env.online()) return null
    try { const blob = await this.remote.downloadPhoto(name); await this.db.put('photos', { name, blob, uploaded: true }); return blob } catch { return null }
  }

  // ------------------------------------------------------------- restore
  async restore(mode: 'missing' | 'overwrite', data: Dataset, photos: { name: string; blob: Blob }[]): Promise<RestoreResult | 'not_ready'> {
    await this.sync()
    if (this.ops.length || this.photosPending || this.netDown || this.problem || !this.env.online()) return 'not_ready'
    let r: RestoreResult
    try {
      for (const p of photos) { await this.remote.uploadPhoto(p.name, p.blob); await this.db.put('photos', { ...p, uploaded: true }) }
      const opId = uuid()
      // The same operation id is reused, so a lost reply cannot apply the restore twice.
      r = await this.remote.restore(opId, mode, data).catch(e => { if (e instanceof RemoteError && e.kind === 'network') return this.remote.restore(opId, mode, data); throw e })
    } catch { return 'not_ready' }
    if (r.status === 'applied') { this.meta = { ...this.meta, cursor: 0 }; await this.db.put('meta', this.meta, 'meta'); await this.sync() }
    return r
  }
}

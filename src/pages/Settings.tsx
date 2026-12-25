import { useEffect, useState, useSyncExternalStore } from 'react'
import { backupFilename, createBackup, download, readBackup, safeName } from '../lib/backup'
import { collectionsCsv, expensesCsv, vehiclesCsv } from '../lib/csv'
import { fmtDate, stamp, today } from '../lib/dates'
import type { Op } from '../lib/db'
import { DICT, nf, serverMsg, type Key } from '../lib/i18n'
import { Btn, Card, DangerBtn, DateT, Field, MoneyIn, num, PageHead, Sheet, show, Text, useApp, useRoute, useSave } from '../ui/app'
import { Icon } from '../ui/icons'

interface InstallEvent extends Event { prompt(): Promise<void> }
let installEvent: InstallEvent | null = null
const subs = new Set<() => void>()
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e as InstallEvent; subs.forEach(f => f()) })

export function SettingsPage() {
  const { t, m, snap, store, lang, open, toast, email } = useApp(), { q } = useRoute()
  const { busy, run } = useSave()
  const [note, setNote] = useState('')
  const inst = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => installEvent)
  const s = snap.data.showrooms[0], name = s?.name ?? ''
  useEffect(() => { if (q.get('s') === 'install') document.getElementById('install')?.scrollIntoView() }, [q])
  const csv = (what: string, c: string) => { download(`${safeName(name)}_${what}_${stamp()}.csv`, c, 'text/csv;charset=utf-8'); toast(t('saved')) }
  return <div className="space-y-6"><PageHead back title={t('settings')} /><div className="grid gap-6 min-[900px]:grid-cols-2 items-start">
    <Card title={<span className="usertext">{name}</span>}><div className="flex flex-wrap justify-between gap-3 mb-4"><p className="text-mute">{t('starting_cash')}</p><b className="num">Rs {nf.format(s?.starting_cash ?? 0)}</b></div><Btn icon="edit" onClick={() => open({ k: 'showroom' })}>{t('change_name')}</Btn>
      <p className="mt-6 text-mute">{t('signed_in_as')}</p><p className="num mb-3 !whitespace-normal break-all">{email}</p><Btn icon="out" className="mb-2" onClick={() => open({ k: 'signout' })}>{t('sign_out')}</Btn></Card>
    <Card title={t('backup')}><p className="mb-4 text-mute">{t('backup_note')}</p>
      <Btn neon icon="down" className="w-full" disabled={busy} onClick={() => run(async () => { const { backup, missing } = await createBackup(snap.data, m.today, n => store.photo(n)); download(backupFilename(name), JSON.stringify(backup)); setNote(missing ? t('backup_missing', { n: missing }) : ''); toast(t('backup_done')) })}>{busy ? t('loading') : t('download_backup')}</Btn>
      {note && <p role="status" className="mt-4 text-warn">{note}</p>}
      <Btn icon="up" className="w-full mt-5" onClick={() => open({ k: 'restore' })}>{t('restore')}</Btn>
      <h3 className="mt-7 mb-3 font-bold">{t('csv')}</h3><div className="flex flex-wrap gap-3 pb-2"><Btn sm onClick={() => csv('vehicles', vehiclesCsv(m, lang))}>{t('csv_vehicles')}</Btn><Btn sm onClick={() => csv('collections', collectionsCsv(m, lang))}>{t('csv_collections')}</Btn><Btn sm onClick={() => csv('expenses', expensesCsv(m, lang))}>{t('csv_expenses')}</Btn></div></Card>
    <Card id="install" title={t('install')}>{matchMedia('(display-mode: standalone)').matches ? <p className="text-good">{t('installed')}</p> : <>{inst && <Btn neon icon="down" className="mb-5" onClick={() => void inst.prompt()}>{t('install_now')}</Btn>}<ul className="space-y-2">{(['install_android', 'install_ios', 'install_pc'] as Key[]).map(k => <li key={k}>{t(k)}</li>)}</ul></>}</Card>
    <SyncCard />
  </div></div>
}

const label = (k: string): Key => (({ purchase_price: 'purchase_price', name: 'name', starting_cash: 'starting_cash', funding: 'funding', investor_id: 'investor', sale_type: 'sale_status', share_pct: 'share_pct', person: 'person', vehicle_id: 'vehicle', seller_name: 'seller', buyer_name: 'buyer' }) as Record<string, Key>)[k] ?? (k in DICT ? (k as Key) : (k.replace(/^(seller|buyer)_/, '') in DICT ? (k.replace(/^(seller|buyer)_/, '') as Key) : 'photo_person'))
function describe(o: Op) { const d = o.data as unknown as Record<string, unknown>; return String(d.reg_no ?? d.receipt_no ?? d.name ?? (typeof d.amount === 'number' ? 'Rs ' + nf.format(d.amount) : '')) }
function Problem({ o }: { o: Op }) {
  const { t, store, open } = useApp()
  const a = o.data as unknown as Record<string, unknown>, b = (o.serverRow ?? null) as unknown as Record<string, unknown> | null
  const skip = ['id', 'owner_id', 'version', 'rev', 'created_at', 'updated_at', 'reg_key', 'deleted_at']
  const diff = b ? Object.keys(b).filter(k => !skip.includes(k) && (a[k] ?? null) !== (b[k] ?? null)) : []
  const cellText = (v: unknown) => v === null || v === undefined || v === '' ? '—' : typeof v === 'number' ? nf.format(v) : String(v)
  const gone = !!b?.deleted_at
  return <li className="rounded-2xl border border-bad/60 bg-black/50 p-4 space-y-3"><p className="font-bold text-lg">{t(`en_${o.entity}`)} · <span className="usertext">{describe(o)}</span></p>
    <p className="text-[#ff9db0]">{t(o.state === 'conflict' ? 'problem_conflict' : 'problem_rejected')}</p>
    {o.state === 'rejected' ? <><p>{t(serverMsg(o.code))}</p><div className="flex flex-wrap gap-3 pb-2">{o.action === 'upsert' && (o.entity === 'vehicles' || o.entity === 'expenses' || o.entity === 'investors') && <Btn sm neon icon="edit" onClick={() => open(o.entity === 'vehicles' ? { k: 'vehicle', id: o.id } : o.entity === 'expenses' ? { k: 'expense', id: o.id } : { k: 'investor', id: o.id })}>{t('open_fix')}</Btn>}<Btn sm icon="sync" onClick={() => void store.retryOp(o.seq!)}>{t('retry')}</Btn><DangerBtn sm label={t('discard_change')} steps={[t('sure')]} onConfirm={() => void store.discard(o.seq!)} /></div></>
      : <>{gone ? <p>{t('deleted_on_server')}</p> : <div className="overflow-x-auto"><table><thead><tr><th>{t('field')}</th><th>{t('mine')}</th><th>{t('server')}</th></tr></thead><tbody>{o.action === 'delete' ? <tr><td>{t('status')}</td><td>{t('op_delete')}</td><td>—</td></tr> : diff.map(k => <tr key={k}><td>{t(label(k))}</td><td className="usertext">{cellText(a[k])}</td><td className="usertext">{cellText(b![k])}</td></tr>)}</tbody></table></div>}
        <div className="flex flex-wrap gap-3 pb-2">{!gone && <Btn sm onClick={() => void store.keepMine(o.seq!)}>{t('keep_mine')}</Btn>}<Btn sm onClick={() => void store.discard(o.seq!)}>{t('use_server')}</Btn></div></>}
  </li>
}
export function SyncCard() {
  const { t, snap, store, reauth } = useApp()
  const bad = snap.ops.filter(o => o.state !== 'pending'), wait = snap.ops.filter(o => o.state === 'pending')
  return <Card title={t('sync_center')} action={<Btn sm icon="sync" disabled={snap.sync === 'syncing'} onClick={() => void store.sync()}>{t('sync_now')}</Btn>}>
    <p className="text-mute mb-3">{t('last_sync')}: {snap.meta.lastSync ? <><DateT d={today(new Date(snap.meta.lastSync))} /> <span className="num">{stamp(new Date(snap.meta.lastSync)).slice(11, 16).replace('-', ':')}</span></> : t('never')}</p>
    {snap.problem === 'auth' && <div className="mb-4 space-y-3"><p className="text-warn">{t('session_expired')}</p><Btn sm neon onClick={reauth}>{t('sign_in')}</Btn></div>}{snap.problem === 'server' && <p className="text-warn mb-4">{t('server_error')}</p>}
    {bad.length > 0 && <ul className="space-y-4 mb-5">{bad.map(o => <Problem key={o.seq} o={o} />)}</ul>}
    {wait.length > 0 && <><h3 className="font-bold mb-2">{t('pending_changes')} (<span className="num">{wait.length}</span>)</h3><ul className="space-y-1">{wait.slice(0, 30).map(o => <li key={o.seq} className="txt">{t(`op_${o.action}`)} · {t(`en_${o.entity}`)} · <span className="usertext">{describe(o)}</span></li>)}</ul></>}
    {snap.photosPending > 0 && <p className="mt-2">{t('pending_photos')}: <b className="num">{snap.photosPending}</b></p>}
    {!snap.ops.length && !snap.photosPending && <p className="text-good flex gap-2 items-center"><Icon n="check" />{t('none_pending')}</p>}
  </Card>
}
export const SyncPage = () => { const { t } = useApp(); return <div className="space-y-6"><PageHead back title={t('sync_center')} /><SyncCard /></div> }

export function ShowroomForm({ close }: { close: () => void }) {
  const { t, snap, store, toast, open } = useApp(), s = snap.data.showrooms[0]
  const [name, setName] = useState(s?.name ?? ''), [cash, setCash] = useState(show(s?.starting_cash ?? 0)), [err, setErr] = useState(false)
  const { busy, run } = useSave()
  const save = () => run(async () => { if (!name.trim()) return setErr(true); await store.put('showrooms', { id: store.uid, name: name.trim(), starting_cash: cash ? num(cash) : 0 }); toast(t('saved')); open(null) })
  return <Sheet narrow title={t('change_name')} onClose={close} footer={<><Btn onClick={close}>{t('cancel')}</Btn><Btn neon icon="check" disabled={busy} onClick={save}>{t('save')}</Btn></>}><div className="grid gap-4"><Field label={t('showroom_name')} err={err ? 'e_name' : undefined}><Text v={name} set={x => { setName(x); setErr(false) }} maxLength={80} name="showroom" /></Field><Field label={t('starting_cash')} hint={t('cash_change_note')}><MoneyIn v={cash} set={setCash} name="starting_cash" /></Field></div></Sheet>
}
export function SignOut({ close }: { close: () => void }) {
  const { t, snap, signOut } = useApp(), n = snap.ops.length + snap.photosPending
  return <Sheet narrow title={t('sign_out')} onClose={close} footer={<><Btn onClick={close}>{t('cancel')}</Btn><Btn danger icon="out" onClick={() => void signOut()}>{t('sign_out')}</Btn></>}><p className="text-lg py-2">{n ? t('signout_pending', { n }) : t('signout_clean')}</p></Sheet>
}

type Loaded = Awaited<ReturnType<typeof readBackup>>
export function RestoreSheet({ close }: { close: () => void }) {
  const { t, snap, store, lang } = useApp()
  const [file, setFile] = useState<Loaded | null>(null), [err, setErr] = useState(''), [mode, setMode] = useState<'missing' | 'overwrite'>('missing'), [typed, setTyped] = useState(''), [done, setDone] = useState('')
  const { busy, run } = useSave()
  const name = snap.data.showrooms[0]?.name ?? ''
  async function pick(f?: File) { setFile(null); setErr(''); setDone(''); if (!f) return; try { setFile(await readBackup(await f.text())) } catch (e) { const k = (e as Error).message; setErr(t(k in DICT ? (k as Key) : 'e_backup_format')) } }
  const start = () => run(async () => {
    setErr('')
    const r = await store.restore(mode, file!.backup.data, file!.photos)
    if (r === 'not_ready') return setErr(t('restore_online'))
    if (r.status === 'rejected') return setErr(`${t('restore_failed')} ${t(serverMsg(r.code))} ${r.code === 'reg_duplicate' && r.detail ? r.detail : ''}`)
    setDone(t('restore_done', { a: r.added!, u: r.updated!, s: r.skipped! })); setFile(null)
  })
  return <Sheet narrow title={t('restore')} onClose={close} footer={file ? <><Btn onClick={close}>{t('cancel')}</Btn><Btn neon icon="up" disabled={busy || (mode === 'overwrite' && typed.trim() !== name.trim())} onClick={start}>{busy ? t('loading') : t('restore_go')}</Btn></> : undefined}>
    {done ? <p role="status" className="text-good text-lg py-3">{done}</p> : <label className="btn w-full cursor-pointer mb-4"><Icon n="up" />{t('choose_file')}<input type="file" accept=".json,application/json" className="sr-only" data-testid="restore-file" onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} /></label>}
    {err && <p role="alert" className="text-[#ff9db0] mb-4">{err}</p>}
    {file && <div className="space-y-4"><div className="rounded-xl border border-good/50 bg-good/5 p-3"><p className="text-good font-bold">{t('restore_found')}</p><p className="usertext text-lg font-bold">{file.backup.showroom_name}</p><p>{t('backup_from')}: {fmtDate(today(new Date(file.backup.exported_at)), lang)}</p><p>{t('records')}: <span className="num">{file.count}</span> · {t('photos')}: <span className="num">{file.photos.length}</span></p></div>
      {(['missing', 'overwrite'] as const).map(k => <label key={k} className={`flex gap-3 rounded-xl border p-3 cursor-pointer ${mode === k ? 'border-teal bg-teal/10' : 'border-line'}`}><input type="radio" name="mode" value={k} checked={mode === k} onChange={() => setMode(k)} className="mt-2 size-5 accent-[#19f0d8] shrink-0" /><span className="txt"><b className="txt block">{t(k === 'missing' ? 'restore_missing' : 'restore_over')}</b><span className="txt block text-mute">{t(k === 'missing' ? 'restore_missing_d' : 'restore_over_d')}</span></span></label>)}
      {mode === 'overwrite' && <Field label={t('restore_type', { n: name })}><Text v={typed} set={setTyped} name="confirm_name" /></Field>}</div>}
  </Sheet>
}

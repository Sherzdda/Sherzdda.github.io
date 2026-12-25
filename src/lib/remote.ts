import type { SupabaseClient } from '@supabase/supabase-js'
import type { Base, Dataset, Entity } from './types'

export interface OpResult { status: 'applied' | 'conflict' | 'rejected'; version?: number; row?: Base | null; code?: string; detail?: string }
export interface Summary { cash: number; stock: number; receivable: number; short: number; profit: number; total: number; investorCapital: number }
export class RemoteError extends Error { constructor(public kind: 'network' | 'auth' | 'server', msg: string) { super(msg) } }
export interface RestoreResult { status: 'applied' | 'rejected'; added?: number; updated?: number; skipped?: number; code?: string; detail?: string }

/** Everything the offline engine needs from the server. */
export interface Remote {
  apply(op: { opId: string; entity: Entity; action: string; id: string; base: number; data: Base }): Promise<OpResult>
  pull(since: number): Promise<Dataset>
  summary(): Promise<Summary>
  restore(opId: string, mode: 'missing' | 'overwrite', data: Dataset): Promise<RestoreResult>
  uploadPhoto(name: string, blob: Blob): Promise<void>
  downloadPhoto(name: string): Promise<Blob>
}
export const BUCKET = 'showroom-private'

function fail(status: number, message: string): never {
  if (status === 0 || /failed to fetch|networkerror|load failed|timed? ?out|aborted/i.test(message)) throw new RemoteError('network', message)
  if (status === 401 || status === 403 || /jwt|not_authenticated/i.test(message)) throw new RemoteError('auth', message)
  throw new RemoteError([502, 503, 504, 520, 521, 522, 523, 524].includes(status) ? 'network' : 'server', message)
}

export function supabaseRemote(sb: SupabaseClient, uid: string): Remote {
  async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data: s, error: se } = await sb.auth.getSession()
    if (!s.session) throw new RemoteError(se && /fetch|network/i.test(se.message) ? 'network' : 'auth', se?.message ?? 'no session')
    if (s.session.user.id !== uid) throw new RemoteError('auth', 'different account')
    const { data, error, status } = await sb.rpc(fn, args)
    if (error) fail(status, error.message)
    return data as T
  }
  return {
    apply: o => rpc('apply_operation', { p_op_id: o.opId, p_entity: o.entity, p_action: o.action, p_id: o.id, p_base_version: o.base, p_data: o.data }),
    pull: since => rpc('pull_changes', { p_since: since }),
    summary: () => rpc('financial_summary', {}),
    restore: (opId, mode, data) => rpc('restore_backup', { p_op_id: opId, p_mode: mode, p_data: data }),
    async uploadPhoto(name, blob) {
      const { error } = await sb.storage.from(BUCKET).upload(`${uid}/${name}`, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '3600' })
      if (!error) return
      const st = Number((error as { statusCode?: string }).statusCode ?? (error as { status?: number }).status ?? 0)
      if (st === 409 || /exists|duplicate/i.test(error.message)) return // an earlier try already stored it
      fail(st, error.message)
    },
    async downloadPhoto(name) {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(`${uid}/${name}`, 60)
      if (error) throw new RemoteError('server', error.message)
      const r = await fetch(data.signedUrl)
      if (!r.ok) throw new RemoteError('server', String(r.status))
      return r.blob()
    },
  }
}

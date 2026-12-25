import { stamp } from './dates'
import { buildModel } from './finance'
import { parties } from './parties'
import { ENTITIES, PHOTO_FIELDS, type Base, type Dataset } from './types'
import type { Key } from './i18n'

export const FORMAT = 'showroom-erp-backup'
export const VERSION = 1
export interface Backup {
  format: string; version: number; exported_at: string; showroom_name: string; starting_cash: number
  data: Dataset; buyers: unknown[]; sellers: unknown[]; totals: Record<string, number>
  photo_references: string[]; photos: Record<string, string>; sha256: string
}
export const safeName = (s: string) => s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'showroom'
export const backupFilename = (name: string, now = new Date()) => `${safeName(name)}_backup_${stamp(now)}.json`

async function sha(s: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')
}
export function photoRefs(d: Dataset): string[] {
  const s = new Set<string>()
  for (const r of [...d.vehicles, ...d.investors] as unknown as Record<string, unknown>[]) for (const f of PHOTO_FIELDS) if (typeof r[f] === 'string' && r[f]) s.add(r[f] as string)
  return [...s]
}
const toB64 = async (b: Blob) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }
const fromB64 = (s: string) => new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))], { type: 'image/jpeg' })

export async function createBackup(d: Dataset, today: string, getPhoto: (n: string) => Promise<Blob | null>, now = new Date()): Promise<{ backup: Backup; missing: number }> {
  const m = buildModel(d, today), refs = photoRefs(d), photos: Record<string, string> = {}
  let missing = 0
  for (const n of refs) { const b = await getPhoto(n); if (b) photos[n] = await toB64(b); else missing++ }
  const who = (k: 'buyer' | 'seller') => parties(k, m.vehicles).map(p => ({ name: p.name, phone: p.phone, cnic: p.cnic, address: p.address, vehicles: p.vehicles.map(f => f.v.reg_no) }))
  const s = d.showrooms[0]
  return { missing, backup: {
    format: FORMAT, version: VERSION, exported_at: now.toISOString(), showroom_name: s?.name ?? '', starting_cash: s?.starting_cash ?? 0,
    data: d, buyers: who('buyer'), sellers: who('seller'), totals: { ...m.t }, photo_references: refs, photos, sha256: await sha(JSON.stringify([d, photos])) } }
}

/** Throws one of the message keys. Nothing is written before every check passes. */
export async function readBackup(text: string): Promise<{ backup: Backup; photos: { name: string; blob: Blob }[]; count: number }> {
  const bad = (k: Key): never => { throw new Error(k) }
  let b: Backup
  try { b = JSON.parse(text) } catch { return bad('e_backup_format') }
  if (!b || typeof b !== 'object' || b.format !== FORMAT || typeof b.version !== 'number') return bad('e_backup_format')
  if (b.version > VERSION) return bad('e_backup_version')
  if (!b.data || !ENTITIES.every(e => Array.isArray(b.data[e])) || typeof b.photos !== 'object' || !b.photos) return bad('e_backup_damaged')
  if ((await sha(JSON.stringify([b.data, b.photos]))) !== b.sha256) return bad('e_backup_damaged')
  const ids = Object.fromEntries(ENTITIES.map(e => [e, new Set((b.data[e] as Base[]).map(r => r?.id))])) as Record<string, Set<string>>
  for (const e of ENTITIES) if ((b.data[e] as Base[]).some(r => typeof r?.id !== 'string') || ids[e].size !== b.data[e].length) return bad('e_backup_damaged')
  if (b.data.collections.some(c => !ids.vehicles.has(c.vehicle_id)) || b.data.investor_txns.some(x => !ids.investors.has(x.investor_id))
    || b.data.vehicles.some(v => v.investor_id && !ids.investors.has(v.investor_id)) || b.data.expenses.some(x => x.vehicle_id && !ids.vehicles.has(x.vehicle_id))) return bad('e_backup_damaged')
  const names = Object.keys(b.photos)
  if (names.some(n => !/^[\w-]+\.jpg$/.test(n))) return bad('e_backup_damaged')
  try { return { backup: b, photos: names.map(name => ({ name, blob: fromB64(b.photos[name]) })), count: ENTITIES.reduce((s, e) => s + b.data[e].length, 0) } } catch { return bad('e_backup_damaged') }
}
export function download(name: string, content: string | Blob, type = 'application/json') {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// All calendar dates are plain 'YYYY-MM-DD' strings in Asia/Karachi. No Date arithmetic across zones.
export const TZ = 'Asia/Karachi'

export function today(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}
export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = split(s)
  return y >= 1950 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
}
const split = (s: string) => s.split('-').map(Number) as [number, number, number]
const pad = (n: number) => String(n).padStart(2, '0')
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** Adds months; the 31st becomes the last day of a shorter month (31 Jan + 1 = 28/29 Feb). */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = split(date)
  const idx = y * 12 + (m - 1) + n
  const ny = Math.floor(idx / 12), nm = (idx % 12) + 1
  return `${ny}-${pad(nm)}-${pad(Math.min(d, daysInMonth(ny, nm)))}`
}
export function addDays(date: string, n: number): string {
  const [y, m, d] = split(date)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = split(a), [y2, m2, d2] = split(b)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}
/** Largest n >= 0 with addMonths(from, n) <= to. */
export function completeMonths(from: string, to: string): number {
  if (to < from) return 0
  const [y1, m1] = split(from), [y2, m2] = split(to)
  const n = (y2 - y1) * 12 + (m2 - m1)
  return Math.max(0, addMonths(from, n) > to ? n - 1 : n)
}
export const monthOf = (date: string) => date.slice(0, 7)
export const prevMonth = (month: string) => addMonths(month + '-01', -1).slice(0, 7)

const EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const UR = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر']
export function fmtDate(date: string | null | undefined, lang: 'ur' | 'en'): string {
  if (!date) return '—'
  const [y, m, d] = split(date.slice(0, 10))
  return lang === 'ur' ? `${d} ${UR[m - 1]} ${y}` : `${d} ${EN[m - 1].slice(0, 3)} ${y}`
}
export function fmtMonth(month: string, lang: 'ur' | 'en'): string {
  const [y, m] = month.split('-').map(Number)
  return `${(lang === 'ur' ? UR : EN)[m - 1]} ${y}`
}
export function stamp(now: Date = new Date()): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]))
  return `${today(now)}_${p.hour}-${p.minute}-${p.second}`
}

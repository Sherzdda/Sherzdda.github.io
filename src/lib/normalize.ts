export function asciiDigits(s: string): string {
  return s.replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x0660))
}
/** Same rule as private.reg_key() in the database. */
export const regKey = (s: string) => asciiDigits(s).replace(/[\s_./-]+/g, '').toUpperCase()
export const digitsOnly = (s: string) => asciiDigits(s).replace(/\D/g, '')

/** Folds text for searching: digits, Arabic/Urdu letter variants, diacritics, case, separators. */
export function fold(s: string): string {
  return asciiDigits(s).normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0300-\u036f]/g, '')
    .replace(/[يىئ]/g, 'ی').replace(/ك/g, 'ک').replace(/[ہةۃھ]/g, 'ه').replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و')
    .toLowerCase().replace(/[\s_./()+-]+/g, '')
}
/** Whole rupees from user text. Accepts Urdu digits and commas. Returns null when it is not a whole number. */
export function parseMoney(s: string): number | null {
  const t = asciiDigits(s).replace(/[,،٬\s]/g, '')
  if (!/^\d{1,13}$/.test(t)) return null
  return Number(t)
}
/** 0300-1234567 for Pakistani mobiles, otherwise the digits as given. */
export function fmtPhone(p: string | null | undefined): string {
  if (!p) return ''
  let d = digitsOnly(p)
  if (d.startsWith('0092')) d = d.slice(4)
  if (d.startsWith('92') && d.length === 12) d = d.slice(2)
  if (/^3\d{9}$/.test(d)) d = '0' + d
  return /^03\d{9}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4)}` : asciiDigits(p).trim()
}
export const telHref = (p: string) => 'tel:' + asciiDigits(p).replace(/[^\d+]/g, '')
export function fmtCnic(c: string | null | undefined): string {
  if (!c) return ''
  const d = digitsOnly(c)
  return d.length === 13 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : asciiDigits(c)
}
export const phoneKey = (p: string) => { const d = digitsOnly(p); return d.length >= 10 ? d.slice(-10) : d }

import type { Model } from './finance'
import { fmtCnic, fmtPhone } from './normalize'
import { t, type Key, type Lang } from './i18n'

function cell(x: string | number | null | undefined): string {
  if (typeof x === 'number') return String(x)
  let s = x ?? ''
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s // never let a spreadsheet run user text as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
/** UTF-8 BOM + CRLF, so Excel and Google Sheets show Urdu correctly. */
export const toCsv = (rows: (string | number | null | undefined)[][]) => '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'

export function vehiclesCsv(m: Model, lang: Lang) {
  const h: Key[] = ['reg_no', 'model', 'purchase_date', 'purchase_price', 'funding', 'investor', 'seller', 'phone', 'cnic', 'address', 'status', 'buyer', 'phone', 'cnic', 'sale_date', 'sale_price', 'profit', 'advance', 'monthly', 'months', 'collected', 'remaining', 'short_amount', 'next_due', 'notes']
  return toCsv([h.map(k => t(k, lang)), ...m.vehicles.map(f => { const v = f.v, i = v.sale_type === 'installment'; return [
    v.reg_no, v.model, v.purchase_date, v.purchase_price, t(v.funding === 'own' ? 'own_money' : 'investor', lang),
    v.investor_id ? m.investorById.get(v.investor_id)?.inv.name : '', v.seller_name, fmtPhone(v.seller_phone), fmtCnic(v.seller_cnic), v.seller_address,
    t(`st_${f.status}`, lang), v.buyer_name, fmtPhone(v.buyer_phone), fmtCnic(v.buyer_cnic), v.sale_date, v.sale_price,
    f.status === 'stock' ? '' : f.profit, ...(i ? [v.advance, v.monthly, v.months, f.collectedInst, f.remaining, f.short, f.nextDue] : Array(7).fill('')), v.notes] })])
}
export function collectionsCsv(m: Model, lang: Lang) {
  const h: Key[] = ['receipt_no', 'date', 'reg_no', 'model', 'buyer', 'phone', 'amount', 'method', 'notes']
  return toCsv([h.map(k => t(k, lang)), ...m.collections.map(c => { const v = m.byId.get(c.vehicle_id)?.v
    return [c.receipt_no, c.date, v?.reg_no, v?.model, v?.buyer_name, fmtPhone(v?.buyer_phone), c.amount, t(`m_${c.method}`, lang), c.notes] })])
}
export function expensesCsv(m: Model, lang: Lang) {
  const h: Key[] = ['date', 'amount', 'category', 'description', 'person', 'reg_no']
  return toCsv([h.map(k => t(k, lang)), ...m.expenses.map(e => [e.date, e.amount, t(`c_${e.category}`, lang), e.description, e.person,
    e.vehicle_id ? (m.byId.get(e.vehicle_id)?.v ?? m.deletedVehicles.get(e.vehicle_id))?.reg_no : ''])])
}

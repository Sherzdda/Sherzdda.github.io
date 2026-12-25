import { isDate } from './dates'
import { availableExcluding, type Model } from './finance'
import { asciiDigits, digitsOnly, regKey } from './normalize'
import type { Key } from './i18n'
import type { Collection, Expense, Investor, InvestorTxn, Vehicle } from './types'

export type Errors = Record<string, Key>
export const MAX = 1_000_000_000_000
const money = (n: number | null, min = 1) => n !== null && Number.isSafeInteger(n) && n >= min && n <= MAX
export const phoneOk = (p: string) => /^\+?\d{10,14}$/.test(asciiDigits(p).replace(/[\s()-]/g, ''))
export const cnicOk = (c: string) => digitsOnly(c).length === 13 && /^[\d\s-]+$/.test(asciiDigits(c).trim())
function contact(e: Errors, prefix: string, phone: string | null, cnic: string | null) {
  if (phone && !phoneOk(phone)) e[prefix + 'phone'] = 'e_phone'
  if (cnic && !cnicOk(cnic)) e[prefix + 'cnic'] = 'e_cnic'
}
function date(e: Errors, field: string, d: string | null, today: string) {
  if (!isDate(d)) e[field] = 'e_date'; else if (d > today) e[field] = 'e_future_date'
}

export function validateVehicle(v: Vehicle, m: Model): Errors {
  const e: Errors = {}
  const old = m.byId.get(v.id)
  if (!regKey(v.reg_no)) e.reg_no = 'e_reg_required'
  else if (m.vehicles.some(f => f.v.id !== v.id && regKey(f.v.reg_no) === regKey(v.reg_no))) e.reg_no = 'e_reg_duplicate'
  if (!v.model.trim()) e.model = 'e_model_required'
  date(e, 'purchase_date', v.purchase_date, m.today)
  if (!money(v.purchase_price)) e.purchase_price = 'e_purchase_price'
  contact(e, 'seller_', v.seller_phone, v.seller_cnic)
  if (v.funding === 'investor') {
    const inv = v.investor_id ? m.investorById.get(v.investor_id) : undefined
    if (!inv) e.investor_id = 'e_investor_required'
    else if (!e.purchase_price && (!old || old.v.investor_id !== v.investor_id || v.purchase_price > old.v.purchase_price)
      && availableExcluding(inv, v.id) < v.purchase_price) e.investor_id = 'e_insufficient_funds'
  }
  if (v.sale_type !== 'none') {
    if (!v.buyer_name?.trim()) e.buyer_name = 'e_buyer_required'
    contact(e, 'buyer_', v.buyer_phone, v.buyer_cnic)
    if (!money(v.sale_price)) e.sale_price = 'e_sale_required'
    if (!isDate(v.sale_date)) e.sale_date = 'e_sale_required'
    else if (v.sale_date > m.today) e.sale_date = 'e_future_date'
    else if (isDate(v.purchase_date) && v.sale_date < v.purchase_date) e.sale_date = 'e_sale_before_purchase'
  }
  if (v.sale_type === 'installment') {
    if (!money(v.advance, 0)) e.advance = 'e_amount'
    else if (!e.sale_price && v.advance > v.sale_price!) e.advance = 'e_advance_too_big'
    if (!money(v.monthly)) e.monthly = 'e_monthly'
    if (!(Number.isInteger(v.months) && v.months >= 1 && v.months <= 240)) e.months = 'e_months'
  }
  if (old?.collections.length) {
    if (v.sale_type !== 'installment') e.sale_type = 'e_vehicle_has_collections'
    else {
      if (!e.sale_price && !e.advance && v.sale_price! - v.advance < old.collectedInst) e.sale_price = 'e_below_collected'
      if (!e.sale_date && old.collections.some(c => c.date < v.sale_date!)) e.sale_date = 'e_collection_before_sale'
    }
  }
  return e
}

export function validateCollection(c: Omit<Collection, 'method'> & { method: string }, m: Model): Errors {
  const e: Errors = {}
  const f = m.byId.get(c.vehicle_id)
  if (!f || f.v.sale_type !== 'installment') { e.vehicle_id = 'e_vehicle_required'; return e }
  date(e, 'date', c.date, m.today)
  if (!e.date && c.date < f.v.sale_date!) e.date = 'e_collection_before_sale'
  if (!money(c.amount)) e.amount = 'e_amount'
  else if (c.amount > f.remaining) e.amount = 'e_exceeds_remaining'
  if (!c.method) e.method = 'e_method'
  return e
}
export function validateInvestor(i: Investor): Errors {
  const e: Errors = {}
  if (!i.name.trim()) e.name = 'e_name'
  contact(e, '', i.phone, i.cnic)
  if (!(i.share_pct >= 0 && i.share_pct <= 100)) e.share_pct = 'e_percent'
  return e
}
export function validateTxn(x: InvestorTxn, m: Model): Errors {
  const e: Errors = {}
  date(e, 'date', x.date, m.today)
  if (!money(x.amount)) e.amount = 'e_amount'
  else if (x.type === 'withdraw' && (m.investorById.get(x.investor_id)?.available ?? 0) < x.amount) e.amount = 'e_insufficient_funds'
  return e
}
export function validateExpense(x: Expense, today: string): Errors {
  const e: Errors = {}
  date(e, 'date', x.date, today)
  if (!money(x.amount)) e.amount = 'e_amount'
  if (!x.category) e.category = 'e_category'
  return e
}

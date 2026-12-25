import { parties } from './parties'
import { addDays, addMonths, completeMonths, daysBetween, monthOf } from './dates'
import type { Collection, Dataset, Expense, Investor, InvestorTxn, Vehicle } from './types'

export type Status = 'stock' | 'cash' | 'ongoing' | 'short' | 'cleared'
export interface VehicleFin {
  v: Vehicle; status: Status; profit: number
  collectedInst: number; totalCollected: number; remaining: number
  elapsed: number; expected: number; short: number; shortCount: number
  nextDue: string | null; collections: Collection[]
}
/** Rounds half away from zero, like PostgreSQL round(numeric). */
export const roundHalf = (n: number) => Math.sign(n) * Math.round(Math.abs(n) + 1e-9) || 0
const sum = <T>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0)

export function vehicleFin(v: Vehicle, collections: Collection[], today: string): VehicleFin {
  const base = { v, collections, elapsed: 0, expected: 0, short: 0, shortCount: 0, nextDue: null as string | null }
  if (v.sale_type === 'none') return { ...base, status: 'stock', profit: 0, collectedInst: 0, totalCollected: 0, remaining: 0 }
  const sale = v.sale_price ?? 0
  const profit = sale - v.purchase_price
  if (v.sale_type === 'cash') return { ...base, status: 'cash', profit, collectedInst: 0, totalCollected: sale, remaining: 0 }

  const collectedInst = sum(collections, c => c.amount)
  const totalCollected = v.advance + collectedInst
  const remaining = Math.max(0, sale - totalCollected)
  const elapsed = Math.min(completeMonths(v.sale_date!, today), v.months)
  const expected = elapsed * v.monthly
  const short = Math.min(Math.max(0, expected - collectedInst), remaining)
  const shortCount = v.monthly > 0 ? Math.ceil(short / v.monthly) : 0
  const nextDue = remaining === 0 ? null : addMonths(v.sale_date!, Math.floor(collectedInst / v.monthly) + 1)
  return { ...base, profit, collectedInst, totalCollected, remaining, elapsed, expected, short, shortCount, nextDue,
    status: remaining === 0 ? 'cleared' : short > 0 ? 'short' : 'ongoing' }
}

export interface InvestorFin {
  inv: Investor; txns: InvestorTxn[]; vehicles: VehicleFin[]
  deposits: number; withdrawals: number; profit: number; share: number
  owed: number; inStock: number; receivable: number; available: number
}
export function investorFin(inv: Investor, txns: InvestorTxn[], vehicles: VehicleFin[]): InvestorFin {
  const deposits = sum(txns.filter(x => x.type === 'deposit'), x => x.amount)
  const withdrawals = sum(txns.filter(x => x.type === 'withdraw'), x => x.amount)
  const profit = sum(vehicles, f => f.profit) // unsold vehicles have profit 0
  const share = roundHalf((profit * inv.share_pct) / 100)
  const owed = deposits - withdrawals + share
  const inStock = sum(vehicles.filter(f => f.status === 'stock'), f => f.v.purchase_price)
  const receivable = sum(vehicles, f => f.remaining)
  return { inv, txns, vehicles, deposits, withdrawals, profit, share, owed, inStock, receivable, available: owed - inStock - receivable }
}
/** Funds available for one vehicle's purchase, ignoring that vehicle itself (used while editing). */
export function availableExcluding(f: InvestorFin, vehicleId: string | null): number {
  return investorFin(f.inv, f.txns, f.vehicles.filter(x => x.v.id !== vehicleId)).available
}

export interface Model {
  today: string
  vehicles: VehicleFin[]; byId: Map<string, VehicleFin>; deletedVehicles: Map<string, Vehicle>
  stock: VehicleFin[]; cashSales: VehicleFin[]; installments: VehicleFin[]
  collections: Collection[]; expenses: Expense[]
  investors: InvestorFin[]; investorById: Map<string, InvestorFin>
  startingCash: number; buyersCount: number; sellersCount: number
  t: {
    collectedInst: number; outstanding: number; collectionPct: number; profit: number
    cash: number; stockValue: number; grand: number; investorCapital: number; ownCapital: number
    monthCollections: number; short: number; expensesToday: number; expensesMonth: number
  }
  overdue: VehicleFin[]; dueSoon: VehicleFin[]
}
const live = <T extends { deleted_at?: string | null }>(a: T[]) => a.filter(x => !x.deleted_at)
const newest = <T extends { date: string; created_at: string }>(a: T, b: T) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)

export function buildModel(d: Dataset, today: string): Model {
  const collections = live(d.collections).sort(newest)
  const expenses = live(d.expenses).sort(newest)
  const txns = live(d.investor_txns).sort(newest)
  const colBy = new Map<string, Collection[]>()
  for (const c of collections) { const a = colBy.get(c.vehicle_id); if (a) a.push(c); else colBy.set(c.vehicle_id, [c]) }
  const vehicles = live(d.vehicles).map(v => vehicleFin(v, colBy.get(v.id) ?? [], today))
    .sort((a, b) => b.v.purchase_date.localeCompare(a.v.purchase_date) || b.v.created_at.localeCompare(a.v.created_at))
  const bySale = (a: VehicleFin, b: VehicleFin) => (b.v.sale_date ?? '').localeCompare(a.v.sale_date ?? '')
  const stock = vehicles.filter(f => f.status === 'stock')
  const cashSales = vehicles.filter(f => f.status === 'cash').sort(bySale)
  const installments = vehicles.filter(f => f.v.sale_type === 'installment').sort(bySale)
  const investors = live(d.investors).map(i => investorFin(i, txns.filter(x => x.investor_id === i.id), vehicles.filter(f => f.v.investor_id === i.id)))
    .sort((a, b) => a.inv.name.localeCompare(b.inv.name))

  const startingCash = d.showrooms[0]?.starting_cash ?? 0
  const collectedInst = sum(installments, f => f.collectedInst)
  const outstanding = sum(installments, f => f.remaining)
  const cash = startingCash + sum(cashSales, f => f.v.sale_price!) + sum(installments, f => f.v.advance) + collectedInst
    + sum(investors, i => i.deposits - i.withdrawals) - sum(vehicles, f => f.v.purchase_price) - sum(expenses, e => e.amount)
  const stockValue = sum(stock, f => f.v.purchase_price)
  const grand = cash + stockValue + outstanding
  const investorCapital = sum(investors, i => i.owed) // already part of cash / stock / receivables, so only split, never added
  const month = monthOf(today), limit = addDays(today, 3)
  return {
    today, vehicles, byId: new Map(vehicles.map(f => [f.v.id, f])), stock, cashSales, installments, collections, expenses, investors,
    deletedVehicles: new Map(d.vehicles.filter(v => v.deleted_at).map(v => [v.id, v])),
    investorById: new Map(investors.map(i => [i.inv.id, i])), startingCash,
    buyersCount: parties('buyer', vehicles).length, sellersCount: parties('seller', vehicles).length,
    t: {
      collectedInst, outstanding, collectionPct: collectedInst + outstanding > 0 ? (collectedInst / (collectedInst + outstanding)) * 100 : 0,
      profit: sum(vehicles, f => f.profit), cash, stockValue, grand, investorCapital, ownCapital: grand - investorCapital,
      monthCollections: sum(collections.filter(c => monthOf(c.date) === month), c => c.amount),
      short: sum(installments, f => f.short),
      expensesToday: sum(expenses.filter(e => e.date === today), e => e.amount),
      expensesMonth: sum(expenses.filter(e => monthOf(e.date) === month), e => e.amount),
    },
    overdue: installments.filter(f => f.short > 0).sort((a, b) => b.shortCount - a.shortCount || (a.nextDue! < b.nextDue! ? -1 : 1) || b.short - a.short),
    dueSoon: installments.filter(f => f.short === 0 && f.nextDue && f.nextDue >= today && f.nextDue <= limit).sort((a, b) => a.nextDue!.localeCompare(b.nextDue!)),
  }
}
/** Overdue: the short amount. Otherwise what is left of the current installment. */
export const amountDue = (f: VehicleFin) => f.short > 0 ? f.short : Math.min(f.remaining, f.v.monthly - (f.collectedInst % f.v.monthly))
export const daysLate = (f: VehicleFin, today: string) => (f.nextDue ? Math.max(0, daysBetween(f.nextDue, today)) : 0)

export interface MonthStatement { month: string; profit: number; investorShare: number; expenses: number; net: number; showroomNet: number; byCategory: [string, number][]; days: { date: string; total: number; items: Expense[] }[] }
export function monthStatement(m: Model, month: string): MonthStatement {
  const sold = m.vehicles.filter(f => f.v.sale_date && monthOf(f.v.sale_date) === month)
  const profit = sum(sold, f => f.profit)
  const investorShare = sum(m.investors, i => roundHalf((sum(sold.filter(f => f.v.investor_id === i.inv.id), f => f.profit) * i.inv.share_pct) / 100))
  const items = m.expenses.filter(e => monthOf(e.date) === month)
  const expenses = sum(items, e => e.amount)
  const cat = new Map<string, number>(), day = new Map<string, Expense[]>()
  for (const e of items) { cat.set(e.category, (cat.get(e.category) ?? 0) + e.amount); day.set(e.date, [...(day.get(e.date) ?? []), e]) }
  return { month, profit, investorShare, expenses, net: profit - expenses, showroomNet: profit - investorShare - expenses,
    byCategory: [...cat].sort((a, b) => b[1] - a[1]), days: [...day].map(([date, it]) => ({ date, items: it, total: sum(it, e => e.amount) })) }
}

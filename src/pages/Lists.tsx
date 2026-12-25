import { useMemo } from 'react'
import { type VehicleFin } from '../lib/finance'
import { nf } from '../lib/i18n'
import { fmtCnic } from '../lib/normalize'
import { parties, type Party } from '../lib/parties'
import type { Collection, Expense } from '../lib/types'
import { Badge, Btn, Card, DangerBtn, DateT, Empty, go, List, Money, PageHead, Stats, Tel, Unsynced, useApp, useRoute, useWide, type Col } from '../ui/app'
import { Icon } from '../ui/icons'
import { Thumb } from '../ui/photo'

const U = ({ s }: { s: string | null | undefined }) => <span className="usertext">{s || '—'}</span>
const openV = (f: VehicleFin) => go('/vehicle/' + f.v.id)
const idV = (f: VehicleFin) => f.v.id
const sum = (a: VehicleFin[], f: (x: VehicleFin) => number) => a.reduce((s, x) => s + f(x), 0)
const Reg = ({ f }: { f: VehicleFin }) => <><span className="whitespace-nowrap">{f.v.reg_no}</span> <Unsynced id={f.v.id} /></>

export function Stock() {
  const { t, m, open } = useApp(), n = m.stock.length
  const add = <Btn neon icon="plus" onClick={() => open({ k: 'vehicle' })}>{t('add_vehicle')}</Btn>
  const cols: Col<VehicleFin>[] = [
    { h: t('reg_no'), c: f => <Reg f={f} /> }, { h: t('model'), c: f => <U s={f.v.model} /> }, { h: t('purchase_date'), c: f => <DateT d={f.v.purchase_date} /> },
    { h: t('funding'), c: f => f.v.investor_id ? <span>{t('investor')}: <U s={m.investorById.get(f.v.investor_id)?.inv.name} /></span> : t('own_money') }, { h: t('purchase_price'), r: true, main: true, c: f => <Money n={f.v.purchase_price} /> }]
  return <div className="space-y-6"><PageHead title={t('stock')}>{n > 0 && add}</PageHead>
    <Card><Stats items={[[t('count'), <span className="num">{nf.format(n)}</span>], [t('total_purchase'), <Money n={m.t.stockValue} />], [t('avg_purchase'), <Money n={n ? Math.round(m.t.stockValue / n) : 0} />]]} /></Card>
    <Card><List rows={m.stock} cols={cols} id={idV} onClick={openV} empty={<Empty text={t('empty_stock')}>{add}</Empty>} /></Card></div>
}

export function CashSales() {
  const { t, m } = useApp(), r = m.cashSales
  const cols: Col<VehicleFin>[] = [
    { h: t('reg_no'), c: f => <Reg f={f} /> }, { h: t('model'), c: f => <U s={f.v.model} /> }, { h: t('sale_date'), c: f => <DateT d={f.v.sale_date} /> }, { h: t('buyer'), c: f => <U s={f.v.buyer_name} /> }, { h: t('phone'), c: f => <Tel p={f.v.buyer_phone} /> },
    { h: t('purchase_price'), r: true, c: f => <Money n={f.v.purchase_price} /> }, { h: t('sale_price'), r: true, c: f => <Money n={f.v.sale_price!} /> }, { h: t('profit'), r: true, main: true, c: f => <Money sign n={f.profit} /> }]
  return <div className="space-y-6"><PageHead title={t('t_cash')} />
    <Card><Stats items={[[t('total_cash_sales'), <Money n={sum(r, f => f.v.sale_price!)} />], [t('total_purchases'), <Money n={sum(r, f => f.v.purchase_price)} />], [t('cash_profit'), <Money sign n={sum(r, f => f.profit)} />]]} /></Card>
    <Card><List rows={r} cols={cols} id={idV} onClick={openV} empty={<Empty text={t('empty_cash')} />} /></Card></div>
}

export function CollectionList({ rows, vehicle }: { rows: Collection[]; vehicle?: boolean }) {
  const { t, m, open, store, toast } = useApp()
  const cols: Col<Collection>[] = [
    { h: t('receipt_no'), c: c => <span className="num">{c.receipt_no} <Unsynced id={c.id} /></span> }, { h: t('date'), c: c => <DateT d={c.date} /> },
    ...(vehicle ? [{ h: t('vehicle'), c: (c: Collection) => <U s={m.byId.get(c.vehicle_id)?.v.reg_no} /> }, { h: t('customer'), c: (c: Collection) => <U s={m.byId.get(c.vehicle_id)?.v.buyer_name} /> }] : []),
    { h: t('method'), c: c => t(`m_${c.method}`) }, { h: t('notes'), c: c => <U s={c.notes} /> }, { h: t('amount'), r: true, main: true, c: c => <Money n={c.amount} /> },
    { h: '', c: c => <DangerBtn sm label={t('void')} steps={[t('confirm_void')]} onConfirm={() => void store.remove('collections', c.id).then(() => toast(t('voided')))} /> }]
  return <List rows={rows} cols={cols} id={c => c.id} onClick={c => open({ k: 'receipt', id: c.id })} empty={<Empty text={t('empty_coll')} />} />
}

export function Installments() {
  const { t, m, open } = useApp(), { q } = useRoute(), wide = useWide()
  const tab = q.get('tab') === 'collections' ? 'collections' : 'vehicles', filter = q.get('filter') ?? 'all'
  const rows = m.installments.filter(f => filter === 'all' || f.status === filter)
  const status: Col<VehicleFin> = { h: t('status'), main: true, c: f => <Badge s={f.status} /> }
  // On a computer the model sits with the status and the phone under the customer, so all columns fit without scrolling.
  const cols: Col<VehicleFin>[] = [
    { h: t('reg_no'), c: f => <Reg f={f} /> },
    ...(wide ? [{ h: `${t('model')} / ${t('status')}`, c: (f: VehicleFin) => <><span className="block mb-1"><U s={f.v.model} /></span><Badge s={f.status} /></> }, { h: `${t('customer')} / ${t('phone')}`, c: (f: VehicleFin) => <><span className="block"><U s={f.v.buyer_name} /></span><Tel p={f.v.buyer_phone} /></> }]
      : [{ h: t('model'), c: (f: VehicleFin) => <U s={f.v.model} /> }, { h: t('customer'), c: (f: VehicleFin) => <U s={f.v.buyer_name} /> }, { h: t('phone'), c: (f: VehicleFin) => <Tel p={f.v.buyer_phone} /> }, status]),
    { h: t('sale_price'), r: true, c: f => <Money n={f.v.sale_price!} /> }, { h: t('advance'), r: true, c: f => <Money n={f.v.advance} /> }, { h: t('monthly'), r: true, c: f => <Money n={f.v.monthly} /> }, { h: t('collected'), r: true, c: f => <Money n={f.collectedInst} /> },
    { h: t('remaining'), r: true, c: f => <Money n={f.remaining} className="font-bold" /> }, { h: t('short_amount'), r: true, c: f => <Money n={f.short} className={f.short ? 'text-[#ff9db0] font-bold' : ''} /> }, { h: t('next_due'), c: f => <DateT d={f.nextDue} /> }]
  return <div className="space-y-6"><PageHead title={t('installments')}><Btn neon icon="plus" onClick={() => open({ k: 'collect' })}>{t('new_collection')}</Btn></PageHead>
    <div role="tablist" className="grid grid-cols-2 gap-4 pb-2">{(['vehicles', 'collections'] as const).map(k => <Btn key={k} role="tab" aria-selected={tab === k} on={tab === k} className="!min-h-14" onClick={() => go('/installments?tab=' + k)}>{t(`tab_${k}`)}</Btn>)}</div>
    {tab === 'vehicles' ? <>
      <div className="flex flex-wrap gap-3 pb-1">{(['all', 'ongoing', 'short', 'cleared'] as const).map(k => <Btn key={k} sm aria-pressed={filter === k} on={filter === k} onClick={() => go('/installments?filter=' + k)}>{t(k === 'all' ? 'all' : `f_${k}`)} <span className="num opacity-80">{m.installments.filter(f => k === 'all' || f.status === k).length}</span></Btn>)}</div>
      <Card><List rows={rows} cols={cols} id={idV} onClick={openV} empty={<Empty text={t(m.installments.length ? 'empty_filter' : 'empty_inst')} />} /></Card></>
      : <><Card><Stats cols="sm:grid-cols-2" items={[[t('t_month_coll'), <Money n={m.t.monthCollections} className="text-2xl" />], [t('total_collections'), <Money n={m.t.collectedInst} className="text-2xl" />]]} /></Card>
        <Card title={t('history')}><CollectionList vehicle rows={m.collections} /></Card></>}
  </div>
}

export function ExpenseList({ rows, plain }: { rows: Expense[]; plain?: boolean }) {
  const { t, m, open, store, toast } = useApp()
  return <ul className="space-y-3">{rows.map(e => { const v = e.vehicle_id ? m.byId.get(e.vehicle_id)?.v ?? m.deletedVehicles.get(e.vehicle_id) : null
    return <li key={e.id} className="rounded-xl border border-line bg-black/40 p-3 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><p><b>{t(`c_${e.category}`)}</b> <Unsynced id={e.id} /></p><p className="text-mute">{plain && <><DateT d={e.date} /> · </>}<span className="usertext">{[e.description, e.person, !plain && v?.reg_no].filter(Boolean).join(' · ')}</span></p></div>
      <div className="flex flex-wrap items-center gap-3"><Money n={e.amount} className="text-lg font-bold" /><Btn sm icon="edit" aria-label={t('edit')} onClick={() => open({ k: 'expense', id: e.id })} /><DangerBtn sm label={t('op_delete')} steps={[t('confirm_delete')]} onConfirm={() => void store.remove('expenses', e.id).then(() => toast(t('deleted')))} /></div></li> })}</ul>
}

export function PartyList({ kind }: { kind: 'buyer' | 'seller' }) {
  const { t, m } = useApp(), rows = useMemo(() => parties(kind, m.vehicles), [kind, m])
  const cols: Col<Party>[] = [{ h: t('name'), c: p => <span className="inline-flex items-center gap-3">{p.photo ? <Thumb small name={p.photo} label={p.name} /> : <span className="size-11 rounded-full bg-violet/25 grid place-items-center"><Icon n="investors" /></span>}<U s={p.name || t('unnamed')} /></span> }, { h: t('phone'), c: p => <Tel p={p.phone} /> }, { h: t('cnic'), c: p => <span className="num">{fmtCnic(p.cnic) || '—'}</span> }, { h: t('vehicle_history'), c: p => <span className="usertext">{p.vehicles.map(f => f.v.reg_no).join('، ')}</span> }, { h: t('count'), r: true, main: true, c: p => <span>{t('vehicles_n', { n: p.vehicles.length })}</span> }]
  return <div className="space-y-6"><PageHead back title={t(kind === 'buyer' ? 'buyers' : 'sellers')} /><Card><List rows={rows} cols={cols} id={p => p.key} onClick={p => go(`/party/${kind}/${encodeURIComponent(p.key)}`)} empty={<Empty text={t(kind === 'buyer' ? 'empty_buyers' : 'empty_sellers')} />} /></Card></div>
}
export function PartyPage({ kind, k }: { kind: 'buyer' | 'seller'; k: string }) {
  const { t, m } = useApp(), p = useMemo(() => parties(kind, m.vehicles).find(x => x.key === k), [kind, k, m])
  if (!p) return <><PageHead back title={t(kind)} /><Card className="mt-6"><Empty text={t('not_found')} /></Card></>
  return <div className="space-y-6"><PageHead back title={<U s={p.name || t('unnamed')} />} />
    <Card title={t(kind === 'buyer' ? 'buyer_info' : 'seller_info')}><Stats items={[[t('phone'), <Tel p={p.phone} />], [t('cnic'), <span className="num">{fmtCnic(p.cnic) || '—'}</span>], ...(kind === 'seller' ? [[t('address'), <U s={p.address} />] as [string, React.ReactNode]] : [])]} />
      <PhotoRow items={[[p.photo, t('photo_person')], [p.cnicFront, t('cnic_front')], [p.cnicBack, t('cnic_back')]]} /></Card>
    <Card title={t('vehicle_history')}><VehicleRows rows={p.vehicles} buying={kind === 'seller'} /></Card></div>
}
export function VehicleRows({ rows, buying, empty }: { rows: VehicleFin[]; buying?: boolean; empty?: string }) {
  const { t } = useApp()
  const cols: Col<VehicleFin>[] = [{ h: t('reg_no'), c: f => <Reg f={f} /> }, { h: t('model'), c: f => <U s={f.v.model} /> }, buying ? { h: t('purchase_date'), c: f => <DateT d={f.v.purchase_date} /> } : { h: t('sale_date'), c: f => <DateT d={f.v.sale_date} /> }, { h: t('purchase_price'), r: true, c: f => <Money n={f.v.purchase_price} /> },
    ...(buying ? [] : [{ h: t('sale_price'), r: true, c: (f: VehicleFin) => f.v.sale_price ? <Money n={f.v.sale_price} /> : '—' }, { h: t('profit'), r: true, c: (f: VehicleFin) => f.status === 'stock' ? '—' : <Money sign n={f.profit} /> }, { h: t('remaining'), r: true, c: (f: VehicleFin) => <Money n={f.remaining} /> }]), { h: t('status'), main: true, c: f => <Badge s={f.status} /> }]
  return <List rows={rows} cols={cols} id={idV} onClick={openV} empty={<Empty text={empty ?? t('no_results')} />} />
}
export const PhotoRow = ({ items }: { items: [string | null, string][] }) => { const a = items.filter(x => x[0]); return a.length ? <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-4 pb-2">{a.map(([n, l]) => <div key={l}><p className="mb-1 text-mute">{l}</p><Thumb name={n} label={l} /></div>)}</div> : null }

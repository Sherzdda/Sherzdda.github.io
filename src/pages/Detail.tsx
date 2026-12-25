import { useState } from 'react'
import { monthOf, prevMonth, addMonths, fmtMonth } from '../lib/dates'
import { monthStatement } from '../lib/finance'
import { nf } from '../lib/i18n'
import { fmtCnic } from '../lib/normalize'
import type { InvestorTxn } from '../lib/types'
import { Badge, Btn, Card, DangerBtn, DateT, Empty, go, List, Money, PageHead, Stats, Tel, Unsynced, useApp, type Col } from '../ui/app'
import { CollectionList, ExpenseList, PhotoRow, VehicleRows } from './Lists'

export function VehiclePage({ id }: { id: string }) {
  const { t, m, open, store, toast } = useApp(), f = m.byId.get(id)
  if (!f) return <div className="space-y-6"><PageHead back title={t('vehicle')} /><Card><Empty text={t('not_found')} /></Card></div>
  const v = f.v, sold = v.sale_type !== 'none', inst = v.sale_type === 'installment'
  const exp = m.expenses.filter(e => e.vehicle_id === id)
  const inv = v.investor_id ? m.investorById.get(v.investor_id) : null
  const pct = v.sale_price ? (f.totalCollected / v.sale_price) * 100 : 0
  const info: [string, React.ReactNode, string?][] = [[t('purchase_date'), <DateT d={v.purchase_date} />], [t('purchase_price'), <Money n={v.purchase_price} />], [t('funding'), inv ? <button className="text-teal underline underline-offset-4 min-h-11 cursor-pointer usertext" onClick={() => go('/investor/' + inv.inv.id)}>{inv.inv.name}</button> : t('own_money')],
    ...(sold ? [[t('sale_date'), <DateT d={v.sale_date} />], [t('sale_price'), <Money n={v.sale_price!} />], [t('profit'), <Money sign n={f.profit} />]] as [string, React.ReactNode][] : [])]
  return <div className="space-y-6">
    <PageHead back title={<><span className="num neontext">{v.reg_no}</span> <span className="usertext text-xl font-semibold">{v.model}</span></>}>{inst && f.remaining > 0 && <Btn neon icon="cash" onClick={() => open({ k: 'collect', vehicleId: id })}>{t('collect')}</Btn>}<Btn icon="edit" onClick={() => open({ k: 'vehicle', id })}>{t('edit')}</Btn></PageHead>
    <div className="flex flex-wrap items-center gap-4"><Badge s={f.status} /><Unsynced id={id} /></div>
    <Card title={t('purchase_details')}><Stats items={info} /></Card>
    {inst && <Card title={t('installments')}><Stats items={[[t('advance'), <Money n={v.advance} />], [t('monthly'), <><Money n={v.monthly} /> <span className="num text-mute">× {v.months}</span></>], [t('collected'), <Money n={f.collectedInst} />], [t('total_collected'), <Money n={f.totalCollected} />], [t('remaining'), <Money n={f.remaining} />], [t('expected'), <Money n={f.expected} />], [t('short_amount'), <Money n={f.short} />, f.short ? 'text-[#ff9db0]' : ''], [t('due'), f.shortCount ? <span className="text-[#ff9db0]">{t('short_count', { n: f.shortCount })}</span> : '—'], [t('next_due'), <DateT d={f.nextDue} />]]} />
      <div className="bar mt-5" role="progressbar" aria-label={t('collected_pct')} aria-valuenow={Math.round(pct)}><i style={{ width: pct + '%' }} /></div></Card>}
    <div className={`grid gap-6 items-start ${sold ? 'min-[900px]:grid-cols-2' : ''}`}>{(sold ? ['buyer', 'seller'] as const : ['seller'] as const).map(p => <Card key={p} title={t(`${p}_info`)}>
      <Stats cols="sm:grid-cols-2" items={[[t('name'), <span className="usertext">{v[`${p}_name`] || '—'}</span>], [t('phone'), <Tel p={v[`${p}_phone`]} />], [t('cnic'), <span className="num">{fmtCnic(v[`${p}_cnic`]) || '—'}</span>], ...(p === 'seller' ? [[t('address'), <span className="usertext">{v.seller_address || '—'}</span>] as [string, React.ReactNode]] : [])]} />
      <PhotoRow items={[[v[`${p}_photo`], t('photo_person')], [v[`${p}_cnic_front`], t('cnic_front')], [v[`${p}_cnic_back`], t('cnic_back')]]} /></Card>)}</div>
    {inst && <Card title={t('history')}><CollectionList rows={f.collections} /></Card>}
    <Card title={t('expenses_of_vehicle')} action={<div className="flex items-center gap-4">{exp.length > 0 && <Money n={exp.reduce((s, e) => s + e.amount, 0)} className="font-bold text-lg" />}<Btn sm icon="plus" onClick={() => open({ k: 'expense', vehicleId: id })}>{t('add_expense')}</Btn></div>}>{exp.length ? <ExpenseList plain rows={exp} /> : <Empty text={t('no_vehicle_expenses')} />}</Card>
    {v.notes && <Card title={t('notes')}><p className="usertext whitespace-pre-wrap">{v.notes}</p></Card>}
    <div className="pt-2 pb-3">{f.collections.length ? <p className="text-mute">{t('e_vehicle_has_collections')}</p> : <DangerBtn label={t('delete_vehicle')} steps={[t('sure'), t('confirm_delete')]} onConfirm={() => void store.remove('vehicles', id).then(() => { toast(t('vehicle_deleted')); go('/stock') })} />}</div>
  </div>
}

export function Investors() {
  const { t, m, open } = useApp()
  const add = <Btn neon icon="plus" onClick={() => open({ k: 'investor' })}>{t('add_investor')}</Btn>
  return <div className="space-y-6"><PageHead title={t('investors')}>{m.investors.length > 0 && add}</PageHead>
    <Card><Stats items={[[t('count'), <span className="num">{nf.format(m.investors.length)}</span>], [t('investor_capital'), <Money n={m.t.investorCapital} />], [t('own_capital'), <Money n={m.t.ownCapital} />]]} /></Card>
    <Card><List rows={m.investors} id={i => i.inv.id} onClick={i => go('/investor/' + i.inv.id)} empty={<Empty text={t('empty_investors')}>{add}</Empty>}
      cols={[{ h: t('name'), c: i => <><span className="usertext">{i.inv.name}</span> <Unsynced id={i.inv.id} /></> }, { h: t('phone'), c: i => <Tel p={i.inv.phone} /> }, { h: t('share_pct'), r: true, c: i => <span className="num">{i.inv.share_pct}%</span> }, { h: t('deposits'), r: true, c: i => <Money n={i.deposits} /> }, { h: t('withdrawals'), r: true, c: i => <Money n={i.withdrawals} /> }, { h: t('profit_share'), r: true, c: i => <Money n={i.share} /> }, { h: t('available'), r: true, c: i => <Money n={i.available} /> }, { h: t('owed'), r: true, main: true, c: i => <Money n={i.owed} className="font-bold" /> }]} /></Card></div>
}
export function InvestorPage({ id }: { id: string }) {
  const { t, m, open, store, toast } = useApp(), i = m.investorById.get(id)
  if (!i) return <div className="space-y-6"><PageHead back title={t('investor')} /><Card><Empty text={t('not_found')} /></Card></div>
  const cols: Col<InvestorTxn>[] = [{ h: t('type'), c: x => <span className={x.type === 'deposit' ? 'text-good' : 'text-warn'}>{t(`x_${x.type}`)} <Unsynced id={x.id} /></span> }, { h: t('date'), c: x => <DateT d={x.date} /> }, { h: t('notes'), c: x => <span className="usertext">{x.notes || '—'}</span> }, { h: t('amount'), r: true, main: true, c: x => <Money n={x.amount} className="font-bold" /> },
    { h: '', c: x => <DangerBtn sm label={t('void')} steps={[t('confirm_void')]} onConfirm={() => { if (x.type === 'deposit' && i.available < x.amount) return toast(t('e_insufficient_funds'), true); void store.remove('investor_txns', x.id).then(() => toast(t('voided'))) }} /> }]
  return <div className="space-y-6"><PageHead back title={<span className="usertext">{i.inv.name}</span>}><Btn neon icon="down" onClick={() => open({ k: 'txn', investorId: id, type: 'deposit' })}>{t('deposit')}</Btn><Btn icon="up" onClick={() => open({ k: 'txn', investorId: id, type: 'withdraw' })}>{t('withdraw')}</Btn><Btn icon="edit" onClick={() => open({ k: 'investor', id })}>{t('edit')}</Btn></PageHead>
    <div className="grid gap-6 min-[900px]:grid-cols-[3fr_2fr] items-start"><Card title={t('statement')}><div className="mb-4"><p className="text-mute">{t('owed')}</p><Money n={i.owed} className="text-3xl font-extrabold" /></div>
      <Stats cols="sm:grid-cols-2" items={[[t('deposits'), <Money n={i.deposits} />], [t('withdrawals'), <Money n={i.withdrawals} />], [`${t('profit_share')} (${i.inv.share_pct}%)`, <Money sign n={i.share} />], [t('in_stock'), <Money n={i.inStock} />], [t('inv_receivable'), <Money n={i.receivable} />], [t('available'), <Money n={i.available} />]]} />{i.receivable > 0 && <p className="mt-3 text-mute text-[.95rem]">{t('funds_note')}</p>}</Card>
      <Card title={t('investor')}><Stats cols="" items={[[t('phone'), <Tel p={i.inv.phone} />], [t('cnic'), <span className="num">{fmtCnic(i.inv.cnic) || '—'}</span>], [t('share_pct'), <span className="num">{i.inv.share_pct}%</span>]]} /><PhotoRow items={[[i.inv.photo, t('photo_person')]]} /></Card></div>
    <Card title={t('funded_vehicles')}><VehicleRows rows={i.vehicles} empty={t('no_funded')} /></Card>
    <Card title={t('txns')}><List rows={i.txns} cols={cols} id={x => x.id} empty={<Empty text={t('no_txns')} />} /></Card>
    {!i.txns.length && !i.vehicles.length && <DangerBtn label={t('delete_investor')} steps={[t('sure'), t('confirm_delete')]} onConfirm={() => void store.remove('investors', id).then(() => { toast(t('deleted')); go('/investors') })} />}
  </div>
}

export function Expenses() {
  const { t, m, lang, open } = useApp(), now = monthOf(m.today)
  const [month, setMonth] = useState(now)
  const s = monthStatement(m, month), prev = monthStatement(m, prevMonth(now)).expenses, max = s.byCategory[0]?.[1] ?? 1
  const add = <Btn neon icon="plus" onClick={() => open({ k: 'expense' })}>{t('add_expense')}</Btn>
  const line = (l: string, n: number, big?: boolean) => <div className={`flex flex-wrap justify-between items-baseline gap-x-4 py-2 border-b border-line ${big ? 'text-xl font-extrabold' : ''}`}><dt>{l}</dt><dd><Money n={n} sign={big} className="font-bold" /></dd></div>
  return <div className="space-y-6"><PageHead title={t('expenses')}>{add}</PageHead>
    <Card><Stats items={[[t('today'), <Money n={m.t.expensesToday} />], [t('this_month'), <Money n={m.t.expensesMonth} />], [t('last_month'), <Money n={prev} />]]} /></Card>
    <div className="flex items-center justify-center gap-4"><Btn sm icon="back" aria-label={t('prev')} onClick={() => setMonth(prevMonth(month))} /><h2 className="text-xl font-bold min-w-40 center !text-center">{fmtMonth(month, lang)}</h2><Btn sm icon="next" aria-label={t('next')} disabled={month >= now} onClick={() => setMonth(addMonths(month + '-01', 1).slice(0, 7))} /></div>
    <div className="grid gap-6 min-[900px]:grid-cols-2 items-start">
      <Card title={t('month_statement')}><dl>{line(t('sold_profit'), s.profit)}{line('− ' + t('expenses'), s.expenses)}{line(t('net_savings'), s.net, true)}{s.investorShare !== 0 && <>{line(t('inv_share_part'), s.investorShare)}{line(t('showroom_net'), s.showroomNet)}</>}</dl></Card>
      <Card title={t('by_category')}>{s.byCategory.length ? <ul className="space-y-4">{s.byCategory.map(([c, n]) => <li key={c}><div className="flex justify-between gap-4 mb-1"><span className="txt">{t(`c_${c as 'food'}`)}</span><span className="whitespace-nowrap"><Money n={n} className="font-bold" /> <span className="num text-mute">{Math.round((n / s.expenses) * 100)}%</span></span></div><div className="bar"><i style={{ width: (n / max) * 100 + '%' }} /></div></li>)}</ul> : <Empty text={t('empty_expenses')} />}</Card></div>
    <Card title={t('daily_list')}>{s.days.length ? <div className="space-y-6">{s.days.map(d => <div key={d.date}><div className="flex justify-between gap-4 mb-2 text-lg font-bold"><h3><DateT d={d.date} /></h3><Money n={d.total} /></div><ExpenseList rows={d.items} /></div>)}</div> : <Empty text={t('empty_expenses')}>{month === now && add}</Empty>}</Card>
  </div>
}

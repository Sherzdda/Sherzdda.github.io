import { useMemo, useState } from 'react'
import { amountDue, type VehicleFin } from '../lib/finance'
import { nf, type Key } from '../lib/i18n'
import { searchVehicles } from '../lib/search'
import { fold } from '../lib/normalize'
import { Badge, Btn, Card, DateT, Empty, go, Money, Tel, useApp } from '../ui/app'
import { Car } from '../ui/Car'
import { Icon, type IconName } from '../ui/icons'

export function SearchBox() {
  const { t, m } = useApp()
  const [q, setQ] = useState('')
  const hits = useMemo(() => searchVehicles(m.vehicles, q), [m, q])
  return <Card>
    <label className="relative block"><span className="sr-only">{t('search')}</span><Icon n="search" className="absolute left-4 top-1/2 -translate-y-1/2 text-teal pointer-events-none" />
      <input type="search" className="in usertext !pl-12 !min-h-14 !text-lg" placeholder={t('search_ph')} value={q} onChange={e => setQ(e.target.value)} autoComplete="off" /></label>
    {fold(q) && (hits.length ? <ul className="mt-4 space-y-3" aria-label={t('search')}>{hits.slice(0, 20).map(f => <li key={f.v.id}><button className="btn rowbtn w-full !justify-between flex-wrap" onClick={() => go('/vehicle/' + f.v.id)}><span className="min-w-0"><b className="text-teal">{f.v.reg_no}</b> <span className="usertext">{f.v.model}</span><span className="block text-mute font-normal text-[.95rem] usertext">{[f.v.buyer_name, f.v.seller_name].filter(Boolean).join(' · ')}</span></span><Badge s={f.status} /></button></li>)}</ul> : <Empty text={t('no_results')} />)}
  </Card>
}
function Reminder({ f }: { f: VehicleFin }) {
  const { t, open } = useApp(), late = f.short > 0
  return <li className={`rounded-2xl border p-3.5 bg-black/50 ${late ? 'border-bad/50' : 'border-warn/40'}`}>
    <div className="flex flex-wrap justify-between items-start gap-x-4 gap-y-1"><button className="rowbtn cursor-pointer min-h-11" onClick={() => go('/vehicle/' + f.v.id)}><b className="text-lg usertext block">{f.v.buyer_name}</b><span className="text-mute usertext">{f.v.reg_no} · {f.v.model}</span></button>
      <div><Money n={amountDue(f)} className="text-xl font-extrabold" /><p className={late ? 'text-[#ff9db0] font-semibold' : 'text-warn font-semibold'}>{late ? t('short_count', { n: f.shortCount }) : <DateT d={f.nextDue} />}</p></div></div>
    <div className="mt-2 mb-1.5 flex flex-wrap items-center justify-between gap-3"><Tel p={f.v.buyer_phone} /><Btn sm neon icon="cash" onClick={() => open({ k: 'collect', vehicleId: f.v.id })}>{t('collect')}</Btn></div>
  </li>
}
export function Home() {
  const { t, m, snap, open } = useApp(), x = m.t
  const [more, setMore] = useState(false)
  const name = snap.data.showrooms[0]?.name ?? ''
  const plate = m.stock[0]?.v.reg_no ?? m.vehicles[0]?.v.reg_no ?? 'SHOWROOM'
  const line = (k: Key, n: number, c = '') => <div className="flex flex-wrap justify-between items-baseline gap-x-4 py-2 border-b border-line"><dt className="text-mute">{t(k)}</dt><dd><Money n={n} className={'text-lg font-bold ' + c} /></dd></div>
  const tiles: [Key, React.ReactNode, string, IconName, string?][] = [
    ['t_stock', nf.format(m.stock.length), '/stock', 'stock'], ['t_inst', nf.format(m.installments.length), '/installments', 'installments'], ['t_cash', nf.format(m.cashSales.length), '/cash', 'cash'],
    ['t_month_coll', <Money n={x.monthCollections} />, '/installments?tab=collections', 'down'], ['t_short', <Money n={x.short} />, '/installments?filter=short', 'warn', x.short ? 'text-[#ff9db0]' : ''],
    ['buyers', nf.format(m.buyersCount), '/buyers', 'investors'], ['sellers', nf.format(m.sellersCount), '/sellers', 'investors'],
    ['t_exp_today', <Money n={x.expensesToday} />, '/expenses', 'expenses'], ['t_exp_month', <Money n={x.expensesMonth} />, '/expenses', 'expenses'], ['investors', nf.format(m.investors.length), '/investors', 'investors'],
  ]
  const od = more ? m.overdue : m.overdue.slice(0, 5)
  return <div className="space-y-7">
    <div className="card hero overflow-hidden px-2 pt-2 md:px-8 md:pt-3"><div className="mx-auto max-w-[860px]"><Car name={name} plate={plate} label={name} /></div></div>
    <div className="grid gap-5 min-[900px]:grid-cols-[1fr_auto] items-start"><SearchBox /><Btn neon icon="plus" className="!min-h-[68px] !px-8 text-lg w-full min-[900px]:mt-3" onClick={() => open({ k: 'vehicle' })}>{t('add_vehicle')}</Btn></div>
    <div className="grid gap-7 min-[900px]:grid-cols-2 items-start">
      <Card title={t('installments')}>
        <div className="grid grid-cols-2 gap-4"><div><p className="text-mute">{t('total_collections')}</p><Money n={x.collectedInst} className="text-2xl md:text-3xl font-extrabold text-good" /></div><div><p className="text-mute">{t('total_outstanding')}</p><Money n={x.outstanding} className="text-2xl md:text-3xl font-extrabold" /></div></div>
        <div className="mt-5 flex justify-between gap-4 mb-1.5"><p>{t('collected_pct')}</p><b className="num">{x.collectionPct.toFixed(1)}%</b></div>
        <div className="bar" role="progressbar" aria-label={t('collected_pct')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x.collectionPct)}><i style={{ width: x.collectionPct + '%' }} /></div>
        <div className="mt-5 pt-4 border-t border-line flex flex-wrap justify-between items-baseline gap-3"><p className="text-lg">{t('total_profit')}</p><Money n={x.profit} sign className="text-2xl font-extrabold" /></div>
      </Card>
      <Card title={t('money_with_us')} id="money"><dl>{line('cash_in_hand', x.cash)}{line('stock_value', x.stockValue)}{line('receivables', x.outstanding)}
        <div className="flex flex-wrap justify-between items-baseline gap-x-4 py-3"><dt className="text-lg font-bold">{t('grand_total')}</dt><dd><Money n={x.grand} className="text-2xl md:text-3xl font-extrabold" /></dd></div></dl>
        <div className="grid grid-cols-2 gap-4 rounded-xl border border-line bg-black/50 p-3"><div><p className="text-mute">{t('investor_capital')}</p><Money n={x.investorCapital} className="text-lg font-bold" /></div><div><p className="text-mute">{t('own_capital')}</p><Money n={x.ownCapital} className="text-lg font-bold" /></div></div><p className="mt-2 text-mute text-[.95rem]">{t('split_note')}</p>
      </Card>
    </div>
    <div className="grid grid-cols-2 min-[900px]:grid-cols-5 gap-x-4 gap-y-6">{tiles.map(([k, v, to, ic, c]) => <button key={k} className="btn tile" onClick={() => go(to)} data-tile={k}><span className="flex items-center gap-2 text-mute font-medium text-[.98rem]"><Icon n={ic} s={18} className="text-teal" />{t(k)}</span><span className={`text-xl md:text-2xl font-extrabold ${c ?? ''}`}>{v}</span></button>)}</div>
    <div className="grid gap-7 min-[900px]:grid-cols-2 items-start">
      <Card title={t('reminders')}>{!m.overdue.length && !m.dueSoon.length ? <Empty text={t('no_reminders')} /> : <div className="space-y-5">
        {od.length > 0 && <div><h3 className="font-bold text-[#ff9db0] mb-2">{t('overdue')} (<span className="num">{m.overdue.length}</span>)</h3><ul className="space-y-3">{od.map(f => <Reminder key={f.v.id} f={f} />)}</ul>{m.overdue.length > 5 && !more && <Btn sm className="mt-4" onClick={() => setMore(true)}>{t('view_all')}</Btn>}</div>}
        {m.dueSoon.length > 0 && <div><h3 className="font-bold text-warn mb-2">{t('due_soon')} (<span className="num">{m.dueSoon.length}</span>)</h3><ul className="space-y-3">{m.dueSoon.map(f => <Reminder key={f.v.id} f={f} />)}</ul></div>}</div>}</Card>
      <SettingsCard />
    </div>
  </div>
}
export function SettingsCard() {
  const { t, open } = useApp()
  return <Card title={t('settings_backup')}><div className="grid gap-4 sm:grid-cols-2 pb-2"><Btn icon="edit" onClick={() => open({ k: 'showroom' })}>{t('change_name')}</Btn><Btn icon="down" onClick={() => go('/settings')}>{t('backup')}</Btn><Btn icon="up" onClick={() => open({ k: 'restore' })}>{t('restore')}</Btn><Btn icon="home" onClick={() => go('/settings?s=install')}>{t('install')}</Btn></div></Card>
}

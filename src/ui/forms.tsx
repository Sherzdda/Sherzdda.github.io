import { useMemo, useState } from 'react'
import { availableExcluding, type VehicleFin } from '../lib/finance'
import { nf, pkr, type Key } from '../lib/i18n'
import { digitsOnly, fmtCnic, fmtPhone, asciiDigits } from '../lib/normalize'
import { uuid } from '../lib/store'
import { CATEGORIES, METHODS, type Category, type Investor, type Method, type SaleType, type Vehicle } from '../lib/types'
import { validateCollection, validateExpense, validateInvestor, validateTxn, validateVehicle, type Errors } from '../lib/validate'
import { Btn, DateIn, DateT, Field, go, hasErr, Money, MoneyIn, num, Seg, Sheet, show, Text, useApp, useSave } from './app'
import { PhotoField, type NewPhotos } from './photo'

const clean = (s: string) => s.trim() || null
const photosOf = (fresh: NewPhotos, used: (string | null)[]) => [...fresh].filter(([n]) => used.includes(n)).map(([name, blob]) => ({ name, blob }))
const Block = ({ title, children }: { title: string; children: React.ReactNode }) => <fieldset className="mb-6 rounded-2xl border border-line bg-black/40 p-4"><legend className="px-2 text-lg font-bold text-teal">{title}</legend><div className="grid gap-4 sm:grid-cols-2">{children}</div></fieldset>
const Footer = ({ busy, save, close, bad }: { busy: boolean; save: () => void; close: () => void; bad?: boolean }) => { const { t } = useApp(); return <><Btn onClick={close}>{t('cancel')}</Btn><Btn neon icon="check" disabled={busy} onClick={save}>{t('save')}</Btn>{bad && <p role="alert" className="basis-full order-first text-[#ff9db0]">{t('e_fix')}</p>}</> }

export function VehicleForm({ id, close }: { id?: string; close: () => void }) {
  const { t, m, store, toast, open } = useApp()
  const old = id ? m.byId.get(id)?.v : undefined
  const [vid] = useState(() => id ?? uuid())
  const [fresh] = useState<NewPhotos>(() => new Map())
  const { busy, run } = useSave()
  const [e, setE] = useState<Errors>({})
  const [f, setF] = useState(() => ({
    reg_no: old?.reg_no ?? '', model: old?.model ?? '', purchase_date: old?.purchase_date ?? m.today, purchase_price: show(old?.purchase_price),
    funding: old?.funding ?? 'own', investor_id: old?.investor_id ?? '',
    seller_name: old?.seller_name ?? '', seller_phone: old?.seller_phone ?? '', seller_cnic: fmtCnic(old?.seller_cnic), seller_address: old?.seller_address ?? '',
    seller_photo: old?.seller_photo ?? null, seller_cnic_front: old?.seller_cnic_front ?? null, seller_cnic_back: old?.seller_cnic_back ?? null,
    sale_type: old?.sale_type ?? ('none' as SaleType),
    buyer_name: old?.buyer_name ?? '', buyer_phone: old?.buyer_phone ?? '', buyer_cnic: fmtCnic(old?.buyer_cnic),
    buyer_photo: old?.buyer_photo ?? null, buyer_cnic_front: old?.buyer_cnic_front ?? null, buyer_cnic_back: old?.buyer_cnic_back ?? null,
    sale_date: old?.sale_date ?? m.today, sale_price: show(old?.sale_price), advance: show(old?.sale_type === 'installment' ? old.advance : null), monthly: show(old?.monthly || null), months: old?.months ? String(old.months) : '', notes: old?.notes ?? '',
  }))
  const up = <K extends keyof typeof f>(k: K) => (x: (typeof f)[K]) => { setF(p => ({ ...p, [k]: x })); setE(p => { const { [k]: _, ...r } = p; return r }) }
  const sold = f.sale_type !== 'none', inst = f.sale_type === 'installment'
  const inv = m.investorById.get(f.investor_id)
  const balance = num(f.sale_price) - (f.advance ? num(f.advance) : 0), months = Number(asciiDigits(f.months))
  const planned = num(f.monthly) * months, suggest = months > 0 && balance > 0 ? Math.ceil(balance / months) : 0

  const save = () => run(async () => {
    const v: Vehicle = {
      id: vid, version: old?.version ?? 0, created_at: old?.created_at ?? '', reg_no: asciiDigits(f.reg_no).trim().replace(/\s+/g, ' ').toUpperCase(), model: f.model.trim(), purchase_date: f.purchase_date, purchase_price: num(f.purchase_price),
      funding: f.funding, investor_id: f.funding === 'investor' ? f.investor_id || null : null,
      seller_name: clean(f.seller_name), seller_phone: clean(asciiDigits(f.seller_phone)), seller_cnic: clean(fmtCnic(f.seller_cnic)), seller_address: clean(f.seller_address),
      seller_photo: f.seller_photo, seller_cnic_front: f.seller_cnic_front, seller_cnic_back: f.seller_cnic_back, sale_type: f.sale_type,
      buyer_name: sold ? clean(f.buyer_name) : null, buyer_phone: sold ? clean(asciiDigits(f.buyer_phone)) : null, buyer_cnic: sold ? clean(fmtCnic(f.buyer_cnic)) : null,
      buyer_photo: sold ? f.buyer_photo : null, buyer_cnic_front: sold ? f.buyer_cnic_front : null, buyer_cnic_back: sold ? f.buyer_cnic_back : null,
      sale_date: sold ? f.sale_date || null : null, sale_price: sold ? num(f.sale_price) : null,
      advance: inst ? (f.advance ? num(f.advance) : 0) : 0, monthly: inst ? num(f.monthly) : 0, months: inst ? months : 0, notes: clean(f.notes),
    }
    const err = validateVehicle(v, m)
    setE(err)
    if (hasErr(err)) { setTimeout(() => document.querySelector('dialog.sheet [role=alert]')?.scrollIntoView({ block: 'center' }), 30); return }
    const { created_at: _c, version: _v, ...row } = v
    await store.put('vehicles', row, photosOf(fresh, [v.seller_photo, v.seller_cnic_front, v.seller_cnic_back, v.buyer_photo, v.buyer_cnic_front, v.buyer_cnic_back]))
    toast(t('saved')); open(null); go('/vehicle/' + vid)
  })
  const person = (p: 'seller' | 'buyer') => <>
    <Field label={t('name')} err={e[`${p}_name`]}><Text v={f[`${p}_name`]} set={up(`${p}_name`)} bad={!!e[`${p}_name`]} /></Field>
    <Field label={t('phone')} err={e[`${p}_phone`]}><Text num type="tel" inputMode="tel" placeholder="0300-1234567" v={f[`${p}_phone`]} set={up(`${p}_phone`)} bad={!!e[`${p}_phone`]} /></Field>
    <Field label={t('cnic')} err={e[`${p}_cnic`]}><Text num inputMode="numeric" placeholder="00000-0000000-0" v={f[`${p}_cnic`]} set={x => up(`${p}_cnic`)(digitsOnly(x).length === 13 ? fmtCnic(x) : x)} bad={!!e[`${p}_cnic`]} /></Field>
    {p === 'seller' && <Field label={t('address')}><Text v={f.seller_address} set={up('seller_address')} /></Field>}
    <div className="sm:col-span-2 grid gap-4 sm:grid-cols-3"><PhotoField label={t('cnic_front')} value={f[`${p}_cnic_front`]} set={up(`${p}_cnic_front`)} fresh={fresh} /><PhotoField label={t('cnic_back')} value={f[`${p}_cnic_back`]} set={up(`${p}_cnic_back`)} fresh={fresh} /><PhotoField label={t('photo_person')} value={f[`${p}_photo`]} set={up(`${p}_photo`)} fresh={fresh} /></div>
  </>
  return <Sheet title={t(old ? 'edit_vehicle' : 'add_vehicle')} onClose={close} footer={<Footer busy={busy} save={save} close={close} bad={hasErr(e)} />}>
    <Block title={t('purchase_details')}>
      <Field label={t('reg_no') + ' *'} err={e.reg_no}><Text v={f.reg_no} set={up('reg_no')} bad={!!e.reg_no} placeholder="LEA-1234" maxLength={30} name="reg_no" /></Field>
      <Field label={t('model') + ' *'} err={e.model}><Text v={f.model} set={up('model')} bad={!!e.model} placeholder="Corolla GLi 2018" maxLength={120} name="model" /></Field>
      <Field label={t('purchase_date') + ' *'} err={e.purchase_date}><DateIn v={f.purchase_date} set={up('purchase_date')} bad={!!e.purchase_date} /></Field>
      <Field label={t('purchase_price') + ' *'} err={e.purchase_price}><MoneyIn v={f.purchase_price} set={up('purchase_price')} bad={!!e.purchase_price} name="purchase_price" /></Field>
      <div className="sm:col-span-2"><p className="mb-1 font-medium">{t('funding')}</p><Seg label={t('funding')} v={f.funding} set={up('funding')} items={[['own', t('own_money')], ['investor', t('investor')]]} /></div>
      {f.funding === 'investor' && <Field wide label={t('select_investor')} err={e.investor_id} hint={inv && <>{t('available_funds')}: <Money n={availableExcluding(inv, vid)} /></>}><select className="in" name="investor_id" aria-invalid={!!e.investor_id} value={f.investor_id} onChange={x => up('investor_id')(x.target.value)}><option value="">—</option>{m.investors.map(i => <option key={i.inv.id} value={i.inv.id}>{i.inv.name}</option>)}</select></Field>}
    </Block>
    <Block title={t('seller_info')}>{person('seller')}</Block>
    <Block title={t('sale_status')}>
      <div className="sm:col-span-2"><Seg label={t('sale_status')} v={f.sale_type} set={up('sale_type')} items={[['none', t('not_sold')], ['cash', t('sold_cash')], ['installment', t('sold_inst')]]} />{e.sale_type && <p role="alert" className="text-[#ff9db0]">{t(e.sale_type)}</p>}</div>
      {sold && <>
        <Field label={t('sale_price') + ' *'} err={e.sale_price} hint={num(f.sale_price) && num(f.purchase_price) ? <>{t('profit')}: <Money sign n={num(f.sale_price) - num(f.purchase_price)} /></> : undefined}><MoneyIn v={f.sale_price} set={up('sale_price')} bad={!!e.sale_price} name="sale_price" /></Field>
        <Field label={t('sale_date') + ' *'} err={e.sale_date}><DateIn v={f.sale_date} set={up('sale_date')} bad={!!e.sale_date} /></Field>
      </>}
      {inst && <>
        <Field label={t('advance')} err={e.advance} hint={balance >= 0 ? <>{t('plan_balance')}: <Money n={balance} /></> : undefined}><MoneyIn v={f.advance} set={up('advance')} bad={!!e.advance} name="advance" /></Field>
        <Field label={t('months') + ' *'} err={e.months}><Text num inputMode="numeric" v={f.months} set={x => up('months')(digitsOnly(x).slice(0, 3))} bad={!!e.months} name="months" /></Field>
        <Field wide label={t('monthly') + ' *'} err={e.monthly}><MoneyIn v={f.monthly} set={up('monthly')} bad={!!e.monthly} name="monthly" /></Field>
        {suggest > 0 && num(f.monthly) !== suggest && planned !== balance && <div className="sm:col-span-2 rounded-xl border border-warn/50 bg-warn/10 p-3 flex flex-wrap items-center gap-3">{planned > 0 && <p className="text-warn grow">{t('plan_warn', { m: months, a: pkr(planned), b: pkr(balance) })}</p>}<Btn sm onClick={() => up('monthly')(nf.format(suggest))}>{t('plan_use', { a: pkr(suggest) })}</Btn></div>}
      </>}
    </Block>
    {sold && <Block title={t('buyer_info')}>{person('buyer')}</Block>}
    <Field label={t('notes')}><textarea className="in usertext" value={f.notes} onChange={x => up('notes')(x.target.value)} maxLength={2000} /></Field>
  </Sheet>
}

export function CollectForm({ vehicleId, close }: { vehicleId?: string; close: () => void }) {
  const { t, m, store, open } = useApp()
  const [id] = useState(uuid)
  const [vid, setVid] = useState(vehicleId ?? '')
  const f: VehicleFin | undefined = m.byId.get(vid)
  const fill = (x?: VehicleFin) => (x ? nf.format(Math.min(x.v.monthly, x.remaining)) : '')
  const [amount, setAmount] = useState(() => fill(m.byId.get(vehicleId ?? '')))
  const [date, setDate] = useState(m.today), [method, setMethod] = useState<Method | ''>(''), [notes, setNotes] = useState('')
  const [e, setE] = useState<Errors>({}), [dup, setDup] = useState('')
  const { busy, run } = useSave()
  const choices = m.installments.filter(x => x.remaining > 0)
  const save = () => run(async () => {
    const receipt_no = `R-${date.replaceAll('-', '').slice(2)}-${id.replaceAll('-', '').slice(0, 6).toUpperCase()}`
    const c = { id, version: 0, created_at: '', vehicle_id: vid, receipt_no, date, amount: num(amount), method: method as Method, notes: clean(notes) }
    const err = validateCollection(c, m)
    setE(err)
    if (hasErr(err)) return
    const same = f!.collections.find(x => x.date === date && x.amount === c.amount)
    if (same && dup !== same.id) { setDup(same.id); return }
    const { created_at: _c, version: _v, ...row } = c
    await store.put('collections', row)
    open({ k: 'receipt', id })
  })
  const same = f?.collections.find(x => x.id === dup)
  return <Sheet narrow title={t('new_collection')} onClose={close} footer={<Footer busy={busy} save={save} close={close} bad={hasErr(e)} />}>
    {!choices.length && !f ? <p className="py-6 text-mute">{t('no_due_vehicle')}</p> : <div className="grid gap-4">
      <Field label={t('select_vehicle')} err={e.vehicle_id}><select className="in" name="vehicle_id" value={vid} aria-invalid={!!e.vehicle_id} onChange={x => { setVid(x.target.value); setAmount(fill(m.byId.get(x.target.value))); setE({}); setDup('') }}><option value="">—</option>{choices.map(x => <option key={x.v.id} value={x.v.id}>{x.v.reg_no} · {x.v.buyer_name} · {x.v.model}</option>)}</select></Field>
      {f && <div className="rounded-xl border border-line bg-black/50 p-3 grid grid-cols-2 gap-x-4 gap-y-2"><p className="col-span-2 font-bold usertext">{f.v.buyer_name} <span className="num text-mute font-normal">{fmtPhone(f.v.buyer_phone)}</span></p><p>{t('remaining')}: <Money n={f.remaining} className="font-bold" /></p><p>{t('short_amount')}: <Money n={f.short} className={f.short ? 'font-bold text-[#ff9db0]' : 'font-bold'} /></p><p className="col-span-2">{t('next_due')}: <DateT d={f.nextDue} /></p></div>}
      <Field label={t('amount')} err={e.amount}><MoneyIn v={amount} set={x => { setAmount(x); setDup(''); setE(({ amount: _, ...r }) => r) }} bad={!!e.amount} name="amount" /></Field>
      <Field label={t('date')} err={e.date}><DateIn v={date} set={x => { setDate(x); setDup(''); setE(({ date: _, ...r }) => r) }} bad={!!e.date} /></Field>
      <div><p className="mb-1 font-medium">{t('method')}</p><Seg label={t('method')} v={method} set={x => { setMethod(x); setE(({ method: _, ...r }) => r) }} items={METHODS.map(x => [x, t(`m_${x}`)])} />{e.method && <p role="alert" className="text-[#ff9db0]">{t(e.method)}</p>}</div>
      <Field label={t('notes')}><textarea className="in usertext" value={notes} onChange={x => setNotes(x.target.value)} maxLength={1000} /></Field>
      {same && <p role="alert" className="rounded-xl border border-warn/60 bg-warn/10 p-3 text-warn">{t('same_payment', { r: same.receipt_no })}</p>}
    </div>}
  </Sheet>
}

export function Receipt({ id, close }: { id: string; close: () => void }) {
  const { t, m, snap } = useApp()
  const c = m.collections.find(x => x.id === id), f = c && m.byId.get(c.vehicle_id)
  // Balance as it stood right after this receipt.
  const after = useMemo(() => { if (!c || !f) return 0; const later = f.collections.slice(0, f.collections.findIndex(x => x.id === id)); return f.remaining + later.reduce((s, x) => s + x.amount, 0) }, [c, f, id])
  if (!c || !f) return null
  const row = (k: Key, v: React.ReactNode) => <div className="flex justify-between gap-4 border-b border-line py-2"><dt className="text-mute">{t(k)}</dt><dd className="font-bold">{v}</dd></div>
  return <Sheet narrow title={t('receipt')} onClose={close} footer={<><Btn icon="print" onClick={() => window.print()}>{t('print')}</Btn><Btn neon onClick={close}>{t('close')}</Btn></>}>
    <div className="receipt"><h3 className="text-2xl font-extrabold usertext">{snap.data.showrooms[0]?.name}</h3><p className="text-mute mb-2">{t('receipt')}</p>
      <dl>{row('receipt_no', <span className="num">{c.receipt_no}</span>)}{row('date', <DateT d={c.date} />)}{row('customer', <span className="usertext">{f.v.buyer_name}</span>)}{row('phone', <span className="num">{fmtPhone(f.v.buyer_phone) || '—'}</span>)}{row('vehicle', <span className="usertext">{f.v.reg_no} · {f.v.model}</span>)}{row('method', t(`m_${c.method}`))}{row('amount', <Money n={c.amount} className="text-2xl" />)}{row('remaining', <Money n={after} />)}{c.notes && row('notes', <span className="usertext">{c.notes}</span>)}</dl></div>
  </Sheet>
}

export function InvestorForm({ id, close }: { id?: string; close: () => void }) {
  const { t, m, store, toast, open } = useApp()
  const old = id ? m.investorById.get(id)?.inv : undefined
  const [iid] = useState(() => id ?? uuid()), [tid] = useState(uuid), [fresh] = useState<NewPhotos>(() => new Map())
  const [f, setF0] = useState({ name: old?.name ?? '', phone: old?.phone ?? '', cnic: fmtCnic(old?.cnic), photo: old?.photo ?? null, pct: String(old?.share_pct ?? 50), deposit: '', date: m.today })
  const [e, setE] = useState<Errors>({})
  const setF = (x: typeof f) => { setF0(x); setE({}) }
  const { busy, run } = useSave()
  const save = () => run(async () => {
    const inv: Investor = { id: iid, version: 0, created_at: '', name: f.name.trim(), phone: clean(asciiDigits(f.phone)), cnic: clean(fmtCnic(f.cnic)), photo: f.photo, share_pct: Math.round(parseFloat(asciiDigits(f.pct).replace('٫', '.')) * 100) / 100, notes: old?.notes ?? null }
    const err = validateInvestor(inv)
    const amount = f.deposit ? num(f.deposit) : 0
    if (!old && amount) Object.assign(err, validateTxn({ id: tid, version: 0, created_at: '', investor_id: iid, date: f.date, type: 'deposit', amount, notes: null }, m))
    setE(err)
    if (hasErr(err)) return
    const { created_at: _c, version: _v, ...row } = inv
    const txn = { id: tid, investor_id: iid, date: f.date, type: 'deposit', amount, notes: null }
    await store.mutate([{ entity: 'investors', row }, ...(!old && amount ? [{ entity: 'investor_txns' as const, row: txn }] : [])], photosOf(fresh, [f.photo]))
    toast(t('saved')); open(null); go('/investor/' + iid)
  })
  return <Sheet narrow title={t(old ? 'edit_investor' : 'add_investor')} onClose={close} footer={<Footer busy={busy} save={save} close={close} bad={hasErr(e)} />}><div className="grid gap-4">
    <Field label={t('name') + ' *'} err={e.name}><Text v={f.name} set={x => setF({ ...f, name: x })} bad={!!e.name} name="name" /></Field>
    <Field label={t('phone')} err={e.phone}><Text num type="tel" placeholder="0300-1234567" v={f.phone} set={x => setF({ ...f, phone: x })} bad={!!e.phone} name="phone" /></Field>
    <Field label={t('cnic')} err={e.cnic}><Text num inputMode="numeric" placeholder="00000-0000000-0" v={f.cnic} set={x => setF({ ...f, cnic: digitsOnly(x).length === 13 ? fmtCnic(x) : x })} bad={!!e.cnic} /></Field>
    <Field label={t('share_pct')} err={e.share_pct} hint={old && Number(f.pct) !== old.share_pct ? <span className="text-warn">{t('pct_warn')}</span> : undefined}><Text num inputMode="decimal" v={f.pct} set={x => setF({ ...f, pct: x })} bad={!!e.share_pct} name="share_pct" /></Field>
    {!old && <><Field label={t('initial_deposit')} err={e.amount}><MoneyIn v={f.deposit} set={x => setF({ ...f, deposit: x })} bad={!!e.amount} name="deposit" /></Field>{f.deposit && <Field label={t('date')} err={e.date}><DateIn v={f.date} set={x => setF({ ...f, date: x })} bad={!!e.date} /></Field>}</>}
    <PhotoField label={t('photo_person')} value={f.photo} set={x => setF({ ...f, photo: x })} fresh={fresh} />
  </div></Sheet>
}

export function TxnForm({ investorId, type, close }: { investorId: string; type: 'deposit' | 'withdraw'; close: () => void }) {
  const { t, m, store, toast, open } = useApp()
  const [id] = useState(uuid), [amount, setAmount] = useState(''), [date, setDate] = useState(m.today), [notes, setNotes] = useState(''), [e, setE] = useState<Errors>({})
  const { busy, run } = useSave()
  const i = m.investorById.get(investorId)
  const save = () => run(async () => {
    const x = { id, investor_id: investorId, date, type, amount: num(amount), notes: clean(notes) }
    const err = validateTxn({ ...x, version: 0, created_at: '' }, m)
    setE(err)
    if (hasErr(err)) return
    await store.put('investor_txns', x)
    toast(t('saved')); open(null)
  })
  return <Sheet narrow title={t(type)} onClose={close} footer={<Footer busy={busy} save={save} close={close} bad={hasErr(e)} />}><div className="grid gap-4">
    {i && <p className="text-lg"><b className="usertext">{i.inv.name}</b> · {t('available')}: <Money n={i.available} /></p>}
    <Field label={t('amount') + ' *'} err={e.amount}><MoneyIn v={amount} set={x => { setAmount(x); setE({}) }} bad={!!e.amount} name="amount" /></Field>
    <Field label={t('date')} err={e.date}><DateIn v={date} set={setDate} bad={!!e.date} /></Field>
    <Field label={t('notes')}><textarea className="in usertext" value={notes} onChange={x => setNotes(x.target.value)} maxLength={1000} /></Field>
  </div></Sheet>
}

export function ExpenseForm({ id, vehicleId, close }: { id?: string; vehicleId?: string; close: () => void }) {
  const { t, m, store, toast, open } = useApp()
  const old = m.expenses.find(x => x.id === id)
  const [eid] = useState(() => id ?? uuid())
  const [f, setF0] = useState({ date: old?.date ?? m.today, amount: show(old?.amount), category: (old?.category ?? '') as Category | '', description: old?.description ?? '', person: old?.person ?? '', vehicle_id: old?.vehicle_id ?? vehicleId ?? '' })
  const [e, setE] = useState<Errors>({})
  const setF = (x: typeof f) => { setF0(x); setE({}) }
  const { busy, run } = useSave()
  const save = () => run(async () => {
    const x = { id: eid, date: f.date, amount: num(f.amount), category: f.category as Category, description: clean(f.description), person: clean(f.person), vehicle_id: f.vehicle_id || null }
    const err = validateExpense({ ...x, version: 0, created_at: '' }, m.today)
    setE(err)
    if (hasErr(err)) return
    await store.put('expenses', x)
    toast(t('saved')); open(null)
  })
  const gone = f.vehicle_id && !m.byId.has(f.vehicle_id) ? m.deletedVehicles.get(f.vehicle_id) : undefined
  return <Sheet narrow title={t(old ? 'edit_expense' : 'add_expense')} onClose={close} footer={<Footer busy={busy} save={save} close={close} bad={hasErr(e)} />}><div className="grid gap-4">
    <Field label={t('amount') + ' *'} err={e.amount}><MoneyIn v={f.amount} set={x => setF({ ...f, amount: x })} bad={!!e.amount} name="amount" /></Field>
    <Field label={t('category') + ' *'} err={e.category}><select className="in" name="category" aria-invalid={!!e.category} value={f.category} onChange={x => setF({ ...f, category: x.target.value as Category })}><option value="">—</option>{CATEGORIES.map(c => <option key={c} value={c}>{t(`c_${c}`)}</option>)}</select></Field>
    <Field label={t('date')} err={e.date}><DateIn v={f.date} set={x => setF({ ...f, date: x })} bad={!!e.date} /></Field>
    <Field label={t('description')}><Text v={f.description} set={x => setF({ ...f, description: x })} /></Field>
    <Field label={t('person')}><Text v={f.person} set={x => setF({ ...f, person: x })} /></Field>
    <Field label={t('related_vehicle')}><select className="in" name="vehicle_id" value={f.vehicle_id} onChange={x => setF({ ...f, vehicle_id: x.target.value })}><option value="">{t('no_vehicle')}</option>{gone && <option value={gone.id}>{gone.reg_no}</option>}{m.vehicles.map(x => <option key={x.v.id} value={x.v.id}>{x.v.reg_no} · {x.v.model}</option>)}</select></Field>
  </div></Sheet>
}

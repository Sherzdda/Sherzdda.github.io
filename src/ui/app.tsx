import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { fmtDate } from '../lib/dates'
import type { Model, Status } from '../lib/finance'
import { nf, t as tr, type Key, type Lang } from '../lib/i18n'
import { asciiDigits, fmtPhone, parseMoney, telHref } from '../lib/normalize'
import type { Errors } from '../lib/validate'
import type { Snapshot, Store } from '../lib/store'
import { Icon, type IconName } from './icons'

export type SheetSpec =
  | { k: 'vehicle'; id?: string } | { k: 'collect'; vehicleId?: string } | { k: 'receipt'; id: string }
  | { k: 'investor'; id?: string } | { k: 'txn'; investorId: string; type: 'deposit' | 'withdraw' }
  | { k: 'expense'; id?: string; vehicleId?: string } | { k: 'showroom' } | { k: 'restore' } | { k: 'signout' }
export interface AppCtx {
  lang: Lang; setLang: (l: Lang) => void; t: (k: Key, v?: Record<string, string | number>) => string
  store: Store; snap: Snapshot; m: Model; open: (s: SheetSpec | null) => void; toast: (msg: string, bad?: boolean) => void
  email: string; signOut: () => Promise<void>; reauth: () => void
}
export const Ctx = createContext<AppCtx>(null!)
export const useApp = () => useContext(Ctx)
export const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>(null!)
export function useT() { const { lang } = useContext(LangCtx); return (k: Key, v?: Record<string, string | number>) => tr(k, lang, v) }

// ---- hash routes: #/path?query
const read = () => location.hash.slice(1) || '/home'
export function useRoute() {
  const h = useSyncExternalStore(f => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, read)
  const [p, q] = h.split('?')
  return { path: p.split('/').filter(Boolean).map(decodeURIComponent), q: new URLSearchParams(q) }
}
export const go = (p: string) => { location.hash = p }
export function useWide(px = 900) {
  return useSyncExternalStore(f => { const m = matchMedia(`(min-width:${px}px)`); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, () => matchMedia(`(min-width:${px}px)`).matches)
}

// ---- small pieces
export const Money = ({ n, className = '', sign }: { n: number; className?: string; sign?: boolean }) => (
  <span className={`num ${sign ? (n < 0 ? 'text-bad' : 'text-good') : n < 0 ? 'text-bad' : ''} ${className}`}>{n < 0 ? '−' : ''}<small className="opacity-70 font-medium">Rs </small>{nf.format(Math.abs(n))}</span>
)
export const DateT = ({ d }: { d: string | null | undefined }) => { const { lang } = useApp(); return <span className="usertext whitespace-nowrap">{fmtDate(d, lang)}</span> }
export const Tel = ({ p }: { p: string | null | undefined }) => p ? <a href={telHref(p)} onClick={e => e.stopPropagation()} className="num inline-flex items-center gap-1.5 min-h-11 text-teal underline decoration-teal/40 underline-offset-4"><Icon n="phone" s={16} />{fmtPhone(p)}</a> : <span className="text-mute">—</span>
export function Btn({ icon, neon, danger, sm, on, className = '', children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconName; neon?: boolean; danger?: boolean; sm?: boolean; on?: boolean }) {
  return <button type="button" {...p} className={`btn ${neon ? 'neon' : ''} ${danger ? 'danger' : ''} ${sm ? 'sm' : ''} ${on ? 'on' : ''} ${className}`}>{icon && <Icon n={icon} s={20} />}{children && <span className="txt center">{children}</span>}</button>
}
export function Card({ title, action, children, className = '', id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`card p-4 md:p-5 ${className}`}>{(title || action) && <div className="flex flex-wrap items-center justify-between gap-3 mb-3"><h2 className="text-xl font-bold">{title}</h2>{action}</div>}{children}</section>
}
export const Empty = ({ text, children }: { text: string; children?: ReactNode }) => <div className="py-8 px-3 flex flex-col items-center gap-4 text-mute"><p className="center max-w-md">{text}</p>{children}</div>
const ST: Record<Status, string> = { stock: 'text-teal border-teal/60 bg-teal/10', cash: 'text-[#8fc0ff] border-blue/70 bg-blue/15', ongoing: 'text-[#cfaeff] border-violet/70 bg-violet/15', short: 'text-[#ff9db0] border-bad/70 bg-bad/15', cleared: 'text-good border-good/60 bg-good/10' }
export const Badge = ({ s }: { s: Status }) => { const { t } = useApp(); return <span className={`inline-block rounded-full border px-3 py-0.5 text-sm font-semibold whitespace-nowrap ${ST[s]}`}>{t(`st_${s}`)}</span> }
export const Unsynced = ({ id }: { id: string }) => { const { t, snap } = useApp(); return snap.pendingIds.has(id) ? <span className="text-warn text-sm font-medium whitespace-nowrap">● {t('unsynced')}</span> : null }
export function Stats({ items, cols = 'sm:grid-cols-3' }: { items: [string, ReactNode, string?][]; cols?: string }) {
  return <dl className={`grid grid-cols-1 gap-x-6 gap-y-3 ${cols}`}>{items.map(([l, v, c], i) => <div key={i} className="min-w-0 flex justify-between items-baseline gap-3 sm:block border-b border-line/60 sm:border-0 pb-1.5 sm:pb-0"><dt className="text-mute text-[.95rem]">{l}</dt><dd className={`font-bold text-lg ${c ?? ''}`}>{v}</dd></div>)}</dl>
}
export function PageHead({ title, back, children }: { title: ReactNode; back?: boolean; children?: ReactNode }) {
  const { t } = useApp()
  return <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3 min-w-0">{back && <Btn sm icon="back" aria-label={t('back')} onClick={() => history.length > 1 ? history.back() : go('/home')} />}<h1 className="text-2xl md:text-3xl font-extrabold min-w-0 break-words">{title}</h1></div><div className="flex flex-wrap gap-3">{children}</div></div>
}

// ---- table on wide screens, cards on phones
export interface Col<T> { h: string; c: (r: T) => ReactNode; r?: boolean; main?: boolean }
export function List<T>({ rows, cols, id, onClick, empty }: { rows: T[]; cols: Col<T>[]; id: (r: T) => string; onClick?: (r: T) => void; empty: ReactNode }) {
  const wide = useWide(), { t } = useApp()
  const [n, setN] = useState(60)
  if (!rows.length) return <>{empty}</>
  const shown = rows.slice(0, n)
  const more = rows.length > n && <div className="flex justify-center pt-4"><Btn sm onClick={() => setN(n + 100)}>{t('show_more')} ({rows.length - n})</Btn></div>
  if (wide) return <><div className="overflow-x-auto"><table><thead><tr>{cols.map((c, i) => <th key={i} className={c.r ? 'r' : ''} scope="col">{c.h}</th>)}</tr></thead>
    <tbody>{shown.map(r => <tr key={id(r)} className={onClick ? 'go' : ''} onClick={onClick && (() => onClick(r))}>{cols.map((c, i) => <td key={i} className={c.r ? 'r' : ''}>{i === 0 && onClick ? <button className="font-bold text-teal cursor-pointer rowbtn min-h-8" onClick={e => { e.stopPropagation(); onClick(r) }}>{c.c(r)}</button> : c.c(r)}</td>)}</tr>)}</tbody></table></div>{more}</>
  return <><ul className="space-y-4">{shown.map(r => (
    <li key={id(r)} className="rounded-2xl border border-line bg-[#090b13] p-3.5 shadow-[0_5px_0_#1a1e33]">
      {onClick ? <button className="rowbtn w-full min-h-11 flex flex-wrap items-center justify-between gap-2 text-lg font-bold cursor-pointer" onClick={() => onClick(r)}>{cols.filter((c, i) => i === 0 || c.main).map((c, i) => <span key={i} className={i === 0 ? 'text-teal' : 'text-base font-semibold'}>{c.c(r)}</span>)}</button>
        : <div className="flex flex-wrap items-center justify-between gap-2 text-lg font-bold">{cols.filter((c, i) => i === 0 || c.main).map((c, i) => <span key={i}>{c.c(r)}</span>)}</div>}
      <dl className="mt-1">{cols.filter((c, i) => i > 0 && !c.main).map((c, i) => <div key={i} className="flex justify-between items-center gap-4 py-0.5"><dt className="text-mute shrink-0">{c.h}</dt><dd className="font-medium min-w-0 break-words">{c.c(r)}</dd></div>)}</dl>
    </li>))}</ul>{more}</>
}

// ---- forms
export function Field({ label, err, hint, children, wide }: { label: string; err?: Key; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  const { t } = useApp()
  return <label className={`block min-w-0 ${wide ? 'sm:col-span-2' : ''}`}><span className="block mb-1 font-medium">{label}</span>{children}{hint && <span className="txt block mt-1 text-mute text-[.95rem]">{hint}</span>}{err && <span role="alert" className="txt block mt-1 text-[#ff9db0] font-medium">{t(err)}</span>}</label>
}
export const Text = ({ v, set, bad, num, ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'> & { v: string; set: (s: string) => void; bad?: boolean; num?: boolean }) => <input {...p} className={`in ${num ? '' : 'usertext'}`} aria-invalid={!!bad} value={v} onChange={e => set(e.target.value)} autoComplete="off" />
/** Accepts Urdu or English digits; shows thousands separators. */
export const MoneyIn = ({ v, set, bad, ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'> & { v: string; set: (s: string) => void; bad?: boolean }) => (
  <input {...p} className="in font-semibold" inputMode="numeric" aria-invalid={!!bad} autoComplete="off" placeholder="0" value={v}
    onChange={e => { const raw = asciiDigits(e.target.value).replace(/[^\d]/g, '').slice(0, 13); set(raw ? nf.format(Number(raw)) : '') }} />
)
export const num = (s: string) => parseMoney(s) ?? NaN
export const show = (n: number | null | undefined) => (n ? nf.format(n) : n === 0 ? '0' : '')
export const DateIn = ({ v, set, bad }: { v: string; set: (s: string) => void; bad?: boolean }) => { const { m } = useApp(); return <input type="date" className="in" aria-invalid={!!bad} value={v} max={m.today} onChange={e => set(e.target.value)} /> }
export function Seg<T extends string>({ v, set, items, label }: { v: T | ''; set: (x: T) => void; items: [T, string][]; label: string }) {
  return <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-3 pb-2">{items.map(([k, l]) => <Btn key={k} sm role="radio" aria-checked={v === k} on={v === k} className="grow" onClick={() => set(k)}>{l}</Btn>)}</div>
}
/** Runs one save at a time, so a second press cannot create a second entry. */
export function useSave() {
  const { toast, t } = useApp()
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  return { busy, run: async (f: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true; setBusy(true)
    try { await f() } catch (e) { console.error(e); toast(t('e_storage'), true) } finally { lock.current = false; setBusy(false) }
  } }
}
export const hasErr = (e: Errors) => Object.keys(e).length > 0
export function Sheet({ title, onClose, children, footer, narrow }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; narrow?: boolean }) {
  const t = useT(), ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}><div className={`card sheetbox ${narrow ? 'narrow' : ''}`}>
    <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2"><h2 className="text-xl font-bold">{title}</h2><Btn sm icon="x" aria-label={t('close')} onClick={onClose} /></div>
    <div className="overflow-y-auto overscroll-contain px-4 pb-6 pt-2 grow">{children}</div>
    {footer && <div className="px-4 pt-3 pb-5 border-t border-line flex flex-wrap gap-3 [&>button]:flex-1 [&>button]:whitespace-nowrap">{footer}</div>}
  </div></dialog>
}
/** Delete needs two confirmations after the first press. Fast repeated taps are ignored. */
export function DangerBtn({ label, steps, onConfirm, sm }: { label: string; steps: string[]; onConfirm: () => void; sm?: boolean }) {
  const [i, setI] = useState(0)
  const last = useRef(0)
  useEffect(() => { if (!i) return; const x = setTimeout(() => setI(0), 7000); return () => clearTimeout(x) }, [i])
  return <Btn danger={i > 0} sm={sm} icon={i ? 'warn' : 'trash'} onClick={() => { const n = Date.now(); if (n - last.current < 450) return; last.current = n; if (i < steps.length) setI(i + 1); else { setI(0); onConfirm() } }}>{i ? steps[i - 1] : label}</Btn>
}

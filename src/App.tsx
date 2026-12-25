import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { t as tr, type Key, type Lang } from './lib/i18n'
import { supabaseRemote } from './lib/remote'
import { Store } from './lib/store'
import { AuthScreen, NewPassword, LangToggle, Shell } from './pages/Auth'
import { Expenses, InvestorPage, Investors, VehiclePage } from './pages/Detail'
import { Home } from './pages/Home'
import { CashSales, Installments, PartyList, PartyPage, Stock } from './pages/Lists'
import { RestoreSheet, SettingsPage, ShowroomForm, SignOut, SyncPage } from './pages/Settings'
import { Btn, Ctx, Field, go, LangCtx, MoneyIn, num, Text, useApp, useRoute, useSave, useT, useWide, type AppCtx, type SheetSpec } from './ui/app'
import { CollectForm, ExpenseForm, InvestorForm, Receipt, TxnForm, VehicleForm } from './ui/forms'
import { Icon, type IconName } from './ui/icons'

// Build-time variables win; otherwise the values come from /config.js, which can be edited after the build.
declare global { interface Window { SHOWROOM_CONFIG?: { URL?: string; KEY?: string } } }
const cfg = window.SHOWROOM_CONFIG, cfgKey = cfg?.KEY?.trim()
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || cfg?.URL?.trim()
const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || (cfgKey && !cfgKey.startsWith('PASTE-') ? cfgKey : undefined)
// The publishable key is public by design; a service-role key must never be used here.
const isSecret = !!anon && (anon.startsWith('sb_secret_') || (() => { try { return JSON.parse(atob(anon.split('.')[1])).role === 'service_role' } catch { return false } })())
const sb = url && anon && !isSecret ? createClient(url, anon, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'showroom-auth' },
  global: { fetch: (i, o) => fetch(i, { ...o, signal: o?.signal ?? AbortSignal.timeout(30000) }) },
}) : null

const USER = 'showroom-user'
type U = { id: string; email: string }
const lsGet = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const lsSet = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* private mode */ } }

export function App() {
  const [lang, setL] = useState<Lang>(() => (lsGet('lang') === 'en' ? 'en' : 'ur'))
  // The last signed-in account opens from local data even without internet.
  const [user, setUser] = useState<U | null>(() => { try { return JSON.parse(lsGet(USER) ?? 'null') } catch { return null } })
  const [recover, setRecover] = useState(false)
  const setLang = useCallback((l: Lang) => { lsSet('lang', l); setL(l) }, [])
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = 'ltr'; document.title = tr('app_name', lang) }, [lang])
  useEffect(() => {
    if (!sb) return
    const { data } = sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') setRecover(true); if (s?.user) { const u = { id: s.user.id, email: s.user.email ?? '' }; lsSet(USER, JSON.stringify(u)); setUser(p => (p?.id === u.id ? p : u)) } })
    return () => data.subscription.unsubscribe()
  }, [])
  return <LangCtx.Provider value={{ lang, setLang }}>{!sb ? <NotConfigured /> : recover ? <NewPassword sb={sb} done={() => { setRecover(false); go('/home') }} /> : !user ? <AuthScreen sb={sb} /> : <Main key={user.id} user={user} lang={lang} setLang={setLang} gone={() => { lsSet(USER, null); setUser(null); go('/home') }} />}</LangCtx.Provider>
}
function NotConfigured() { const t = useT(); return <Shell title={t('config_title')}><p>{t('config_text')}</p></Shell> }

const NAV: [Key, string, IconName][] = [['home', '/home', 'home'], ['stock', '/stock', 'stock'], ['installments', '/installments', 'installments'], ['cash', '/cash', 'cash'], ['investors', '/investors', 'investors'], ['expenses', '/expenses', 'expenses']]
function Main({ user, lang, setLang, gone }: { user: U; lang: Lang; setLang: (l: Lang) => void; gone: () => void }) {
  const store = useMemo(() => new Store(user.id, supabaseRemote(sb!, user.id)), [user.id])
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const [sheet, setSheet] = useState<SheetSpec | null>(null)
  const [toasts, setToasts] = useState<{ id: number; msg: string; bad?: boolean }[]>([])
  const [login, setLogin] = useState(false), [failed, setFailed] = useState(false)
  const n = useRef(0)
  const t = useCallback((k: Key, v?: Record<string, string | number>) => tr(k, lang, v), [lang])
  const opened = useRef(false)
  useEffect(() => { if (!opened.current) { opened.current = true; store.open().catch(e => { console.error(e); setFailed(true) }) } }, [store])
  const toast = useCallback((msg: string, bad?: boolean) => { const id = ++n.current; setToasts([{ id, msg, bad }]); setTimeout(() => setToasts(p => p.filter(x => x.id !== id)), bad ? 6000 : 3000) }, [])
  const route = useRoute()
  const path = route.path.join('/')
  useEffect(() => { window.scrollTo(0, 0); setSheet(null) }, [path])
  const signOut = async () => { const pending = store.getSnapshot().ops.length + store.getSnapshot().photosPending; await store.close(pending === 0); await sb!.auth.signOut({ scope: 'local' }).catch(() => {}); lsSet('showroom-auth', null); gone() }
  const ctx: AppCtx = { lang, setLang, t, store, snap, m: snap.model, open: setSheet, toast, email: user.email, signOut, reauth: () => setLogin(true) }
  const close = () => setSheet(null)

  if (failed) return <Shell title={t('app_name')}><p role="alert">{t('e_storage')}</p></Shell>
  if (login) return <AuthScreen sb={sb!} close={() => { setLogin(false); void store.sync() }} />
  if (!snap.ready) return <Shell title={t('loading')}><span /></Shell>
  if (!snap.data.showrooms.length) return <Ctx.Provider value={ctx}>{snap.meta.pulledOnce ? <Setup /> : <Shell title={t(snap.problem === 'auth' ? 'sign_in' : 'first_pull')}>{snap.sync === 'offline' || snap.sync === 'error' ? <><p role="alert" className="text-[#ff9db0] mb-5">{t(snap.problem === 'auth' ? 'session_expired' : 'e_network')}</p><div className="flex flex-wrap gap-4 pb-2"><Btn neon icon="sync" onClick={() => snap.problem === 'auth' ? setLogin(true) : void store.sync()}>{t(snap.problem === 'auth' ? 'sign_in' : 'retry')}</Btn><Btn icon="out" onClick={() => void signOut()}>{t('sign_out')}</Btn></div></> : <p className="text-mute">{t('loading')}</p>}</Shell>}</Ctx.Provider>
  const [a, b, c] = route.path
  const page = a === 'stock' ? <Stock /> : a === 'installments' ? <Installments /> : a === 'cash' ? <CashSales /> : a === 'investors' ? <Investors /> : a === 'expenses' ? <Expenses /> : a === 'vehicle' ? <VehiclePage key={b} id={b} /> : a === 'investor' ? <InvestorPage key={b} id={b} /> : a === 'buyers' ? <PartyList key="b" kind="buyer" /> : a === 'sellers' ? <PartyList key="s" kind="seller" /> : a === 'party' ? <PartyPage kind={b === 'seller' ? 'seller' : 'buyer'} k={c} /> : a === 'settings' ? <SettingsPage /> : a === 'sync' ? <SyncPage /> : <Home />
  return <Ctx.Provider value={ctx}><Frame a={a ?? 'home'}>{page}</Frame>
    {sheet && (sheet.k === 'vehicle' ? <VehicleForm key={sheet.id ?? 'new'} id={sheet.id} close={close} /> : sheet.k === 'collect' ? <CollectForm vehicleId={sheet.vehicleId} close={close} /> : sheet.k === 'receipt' ? <Receipt id={sheet.id} close={close} /> : sheet.k === 'investor' ? <InvestorForm id={sheet.id} close={close} /> : sheet.k === 'txn' ? <TxnForm investorId={sheet.investorId} type={sheet.type} close={close} /> : sheet.k === 'expense' ? <ExpenseForm id={sheet.id} vehicleId={sheet.vehicleId} close={close} /> : sheet.k === 'showroom' ? <ShowroomForm close={close} /> : sheet.k === 'restore' ? <RestoreSheet close={close} /> : <SignOut close={close} />)}
    <div className="fixed z-50 inset-x-3 bottom-28 min-[900px]:bottom-8 flex flex-col items-center gap-2 pointer-events-none" aria-live="polite">{toasts.map(x => <div key={x.id} className={`toast rounded-xl border px-5 py-3 font-semibold bg-[#0c0f1b] shadow-2xl ${x.bad ? 'border-bad text-[#ff9db0]' : 'border-good text-good'}`}><p>{x.msg}</p></div>)}</div>
  </Ctx.Provider>
}
function SyncPill() {
  const { snap, t } = useApp(), n = snap.ops.length + snap.photosPending
  const c = { saved: 'text-good', offline: 'text-warn', pending: 'text-warn', syncing: 'text-[#8fc0ff]', error: 'text-[#ff9db0]' }[snap.sync]
  return <button className={`btn sm !px-3 ${c}`} onClick={() => go('/sync')} data-sync={snap.sync}><span className="center text-sm sm:text-base">{snap.sync === 'saved' ? t('s_saved') : snap.sync === 'offline' ? t('s_offline', { n }) : snap.sync === 'pending' ? t('s_pending', { n }) : snap.sync === 'syncing' ? t('s_syncing') : t('s_error')}</span></button>
}
function Frame({ a, children }: { a: string; children: React.ReactNode }) {
  const { t, snap, lang } = useApp(), wide = useWide(), upd = useSyncExternalStore(f => { window.addEventListener('sw-update', f); return () => window.removeEventListener('sw-update', f) }, () => !!window.__swWaiting)
  const active = a === 'vehicle' ? '' : a === 'investor' ? 'investors' : a
  const nav = NAV.map(([k, to, ic]) => <button key={k} className={`btn nav ${active === k ? 'on' : ''}`} aria-label={t(k)} aria-current={active === k ? 'page' : undefined} onClick={() => go(to)}><Icon n={ic} /><span className="center">{!wide && k === 'installments' && lang === 'en' ? 'Install\u00ADments' : t(k)}</span></button>)
  return <div className="mx-auto max-w-[1280px] px-3 sm:px-5 pb-32 min-[900px]:pb-12">
    <header className="flex items-center justify-between gap-2 py-3"><button className="rowbtn min-w-0 cursor-pointer min-h-11" onClick={() => go('/home')}><span className="neontext usertext font-extrabold text-xl sm:text-2xl line-clamp-2 leading-[1.6] break-words">{snap.data.showrooms[0]?.name}</span></button><div className="flex gap-2 shrink-0 pb-1.5"><SyncPill /><LangToggle /><Btn sm icon="gear" className="!px-2.5" aria-label={t('settings')} onClick={() => go('/settings')} /></div></header>
    {upd && <div className="card p-3 mb-5 flex flex-wrap items-center justify-between gap-3"><p>{t('update_ready')}</p><Btn sm neon onClick={() => window.__swWaiting?.postMessage('skip')}>{t('update_now')}</Btn></div>}
    {wide && <nav aria-label={t('main_menu')} className="grid grid-cols-6 gap-4 pt-3 pb-8">{nav}</nav>}
    <main className="pt-1">{children}</main>
    {!wide && <nav aria-label={t('main_menu')} className="bottomnav">{nav}</nav>}
  </div>
}
function Setup() {
  const { t, store, signOut } = useApp()
  const [name, setName] = useState(''), [cash, setCash] = useState(''), [bad, setBad] = useState(false)
  const { busy, run } = useSave()
  return <Shell title={t('welcome')} name={name || 'SHOWROOM'}><form className="grid gap-4" onSubmit={e => { e.preventDefault(); void run(async () => { if (!name.trim()) return setBad(true); await store.put('showrooms', { id: store.uid, name: name.trim(), starting_cash: cash ? num(cash) : 0 }) }) }}>
    <Field label={t('showroom_name') + ' *'} err={bad ? 'e_name' : undefined} hint={t('setup_hint')}><Text v={name} set={x => { setName(x); setBad(false) }} maxLength={80} name="showroom" /></Field><Field label={t('starting_cash')}><MoneyIn v={cash} set={setCash} name="starting_cash" /></Field>
    <button className="btn neon" disabled={busy}>{t('start')}</button><Btn icon="out" onClick={() => void signOut()}>{t('sign_out')}</Btn></form></Shell>
}

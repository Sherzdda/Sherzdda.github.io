import { useState, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Key } from '../lib/i18n'
import { Btn, LangCtx, useT } from '../ui/app'
import { useContext } from 'react'
import { Car } from '../ui/Car'

export function LangToggle() {
  const { lang, setLang } = useContext(LangCtx), t = useT()
  return <button type="button" className="btn sm !px-3" aria-label={t('switch_lang')} onClick={() => setLang(lang === 'ur' ? 'en' : 'ur')}><span className={lang === 'en' ? 'text-teal' : 'text-mute'}>EN</span><span className="text-line">/</span><span className={lang === 'ur' ? 'text-teal' : 'text-mute'}>اردو</span></button>
}
export function Shell({ title, children, name = 'SHOWROOM' }: { title: string; children: ReactNode; name?: string }) {
  return <main className="min-h-dvh max-w-xl mx-auto p-4 flex flex-col gap-5 justify-center"><div className="flex justify-end"><LangToggle /></div><Car name={name} plate="SHOWROOM" label={name} /><section className="card p-5 mb-4"><h1 className="text-2xl font-extrabold mb-4">{title}</h1>{children}</section></main>
}
export function AuthScreen({ sb, close }: { sb: SupabaseClient; close?: () => void }) {
  const t = useT()
  const [up, setUp] = useState(false), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState<Key | null>(null), [note, setNote] = useState<Key | null>(null), [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setNote(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('e_email')
    if (pw.length < 8) return setErr('e_password')
    setBusy(true)
    try {
      const cred = { email: email.trim().toLowerCase(), password: pw }
      const { data, error } = up ? await sb.auth.signUp(cred) : await sb.auth.signInWithPassword(cred)
      if (error) setErr(/fetch|network|timed?.?out/i.test(error.message) || error.status === 0 || error.status === 502 ? 'e_network' : /not confirmed/i.test(error.message) ? 'e_unconfirmed' : up ? 'e_signup' : 'e_login')
      else if (up && !data.session) { setNote('check_email'); setUp(false) }
      else close?.()
    } catch { setErr('e_network') } finally { setBusy(false) }
  }
  async function forgot() {
    setErr(null); setNote(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('e_email')
    setBusy(true)
    const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: location.origin })
    setBusy(false)
    if (error && /fetch|network/i.test(error.message)) setErr('e_network'); else setNote('reset_sent')
  }
  return <Shell title={t(up ? 'sign_up' : 'sign_in')}><form onSubmit={submit} noValidate className="grid gap-4">
    <label><span className="block mb-1">{t('email')}</span><input className="in" type="email" name="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label><span className="block mb-1">{t('password')}</span><input className="in" type="password" name="password" autoComplete={up ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} /></label>
    {err && <p role="alert" className="text-[#ff9db0]">{t(err)}</p>}{note && <p role="status" className="text-good">{t(note)}</p>}
    <button className="btn neon w-full" disabled={busy}>{busy ? t('loading') : t(up ? 'sign_up' : 'sign_in')}</button>
    <Btn onClick={() => { setUp(!up); setErr(null) }}>{t(up ? 'have_account' : 'need_account')}</Btn>{!up && <Btn onClick={() => void forgot()} disabled={busy}>{t('forgot')}</Btn>}{close && <Btn onClick={close}>{t('back')}</Btn>}
    <p className="text-mute">{t('login_private')}</p></form></Shell>
}
export function NewPassword({ sb, done }: { sb: SupabaseClient; done: () => void }) {
  const t = useT()
  const [pw, setPw] = useState(''), [err, setErr] = useState<Key | null>(null), [busy, setBusy] = useState(false)
  return <Shell title={t('new_password')}><form noValidate className="grid gap-4" onSubmit={async e => { e.preventDefault(); if (pw.length < 8) return setErr('e_password'); setBusy(true); const { error } = await sb.auth.updateUser({ password: pw }); setBusy(false); if (error) setErr('e_new_password'); else done() }}>
    <label><span className="block mb-1">{t('password')}</span><input className="in" type="password" name="password" autoComplete="new-password" value={pw} onChange={e => { setPw(e.target.value); setErr(null) }} /></label>
    {err && <p role="alert" className="text-[#ff9db0]">{t(err)}</p>}<button className="btn neon" disabled={busy}>{t('save')}</button><Btn onClick={done}>{t('cancel')}</Btn></form></Shell>
}

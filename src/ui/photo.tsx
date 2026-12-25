import { useEffect, useRef, useState } from 'react'
import { preparePhoto } from '../lib/photos'
import { Btn, Sheet, useApp } from './app'
import { Icon } from './icons'

export type NewPhotos = Map<string, Blob>
function usePhotoUrl(name: string | null, fresh?: NewPhotos) {
  const { store } = useApp()
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let u: string | null = null, off = false
    setUrl(null)
    if (name) void (async () => { const b = fresh?.get(name) ?? (await store.photo(name)); if (b && !off) { u = URL.createObjectURL(b); setUrl(u) } })()
    return () => { off = true; if (u) URL.revokeObjectURL(u) }
  }, [name, fresh, store])
  return url
}
export function Thumb({ name, label, fresh, small }: { name: string | null; label: string; fresh?: NewPhotos; small?: boolean }) {
  const { t } = useApp()
  const url = usePhotoUrl(name, fresh)
  const [big, setBig] = useState(false)
  if (!name) return null
  return <>
    <button type="button" aria-label={label} disabled={!url} onClick={e => { e.stopPropagation(); setBig(true) }} className={`${small ? 'size-14' : 'w-full h-32'} rounded-xl overflow-hidden border border-violet/60 bg-[#05060c] cursor-zoom-in shadow-[0_5px_0_#1a1e33]`}>
      {url ? <img src={url} alt={label} className="size-full object-cover" /> : small ? <Icon n="image" className="mx-auto text-mute" /> : <span className="txt center block text-mute text-sm p-2">{t('photo_wait')}</span>}
    </button>
    {big && url && <Sheet title={label} onClose={() => setBig(false)}><img src={url} alt={label} className="mx-auto max-h-[74dvh] rounded-xl" /></Sheet>}
  </>
}
export function PhotoField({ label, value, set, fresh }: { label: string; value: string | null; set: (n: string | null) => void; fresh: NewPhotos }) {
  const { t, toast } = useApp()
  const [ask, setAsk] = useState(false), [busy, setBusy] = useState(false)
  const cam = useRef<HTMLInputElement>(null), gal = useRef<HTMLInputElement>(null)
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    try { const p = await preparePhoto(f); fresh.set(p.name, p.blob); set(p.name); setAsk(false) } catch { toast(t('e_photo'), true) } finally { setBusy(false) }
  }
  return <div role="group" aria-label={label} className="min-w-0"><div className="mb-1 font-medium"><p>{label}</p></div>
    <Thumb name={value} label={label} fresh={fresh} />
    <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={pick} data-testid="camera" /><input ref={gal} type="file" accept="image/*" hidden onChange={pick} data-testid="gallery" />
    <div className="flex flex-wrap gap-2 mt-2.5 mb-2">{busy ? <p className="text-mute">{t('loading')}</p> : ask
      ? <><Btn sm icon="camera" on onClick={() => cam.current!.click()}>{t('camera')}</Btn><Btn sm icon="image" on onClick={() => gal.current!.click()}>{t('gallery')}</Btn></>
      : <><Btn sm icon="camera" onClick={() => setAsk(true)}>{value ? t('change') : t('add_photo')}</Btn>{value && <Btn sm onClick={() => set(null)}>{t('remove')}</Btn>}</>}</div>
  </div>
}

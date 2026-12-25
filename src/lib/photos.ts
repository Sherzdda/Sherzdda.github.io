export const MAX_SIDE = 1600
const TARGET = 700_000
export const fitSize = (w: number, h: number, max = MAX_SIDE) => { const k = Math.min(1, max / Math.max(w, h)); return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) } }

async function decode(file: Blob): Promise<{ src: CanvasImageSource; w: number; h: number; free: () => void }> {
  try {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { src: b, w: b.width, h: b.height, free: () => b.close() }
  } catch {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    await img.decode()
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, free: () => URL.revokeObjectURL(url) }
  }
}
/** Shrinks to 1600 px at most, converts to JPEG, and drops camera metadata such as GPS location. */
export async function preparePhoto(file: Blob): Promise<{ name: string; blob: Blob }> {
  const d = await decode(file)
  const { w, h } = fitSize(d.w, d.h)
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h)
  g.imageSmoothingQuality = 'high'
  g.drawImage(d.src, 0, 0, w, h)
  d.free()
  let blob: Blob | null = null
  for (const q of [0.86, 0.78, 0.7]) {
    blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', q))
    if (blob && blob.size <= TARGET) break
  }
  if (!blob) throw new Error('encode')
  return { name: crypto.randomUUID() + '.jpg', blob }
}

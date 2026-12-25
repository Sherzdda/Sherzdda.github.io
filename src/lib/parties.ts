import { digitsOnly, fold, phoneKey } from './normalize'
import type { VehicleFin } from './finance'

export interface Party { key: string; kind: 'buyer' | 'seller'; name: string; phone: string; cnic: string; address: string; photo: string | null; cnicFront: string | null; cnicBack: string | null; vehicles: VehicleFin[] }

/** One person = same CNIC; without a CNIC, same phone and name; otherwise same name. */
export function parties(kind: 'buyer' | 'seller', vehicles: VehicleFin[]): Party[] {
  const rows = vehicles.filter(f => kind === 'seller' || f.v.sale_type !== 'none').map(f => {
    const v = f.v
    return kind === 'buyer'
      ? { f, name: v.buyer_name, phone: v.buyer_phone, cnic: v.buyer_cnic, address: null, photo: v.buyer_photo, front: v.buyer_cnic_front, back: v.buyer_cnic_back, date: v.sale_date ?? '' }
      : { f, name: v.seller_name, phone: v.seller_phone, cnic: v.seller_cnic, address: v.seller_address, photo: v.seller_photo, front: v.seller_cnic_front, back: v.seller_cnic_back, date: v.purchase_date }
  }).filter(r => r.name || r.phone || r.cnic).sort((a, b) => b.date.localeCompare(a.date))
  const softKey = (r: (typeof rows)[number]) => `${fold(r.name ?? '')}|${phoneKey(r.phone ?? '')}`
  const cnicBySoft = new Map<string, string>()
  for (const r of rows) { const c = digitsOnly(r.cnic ?? ''); if (c && phoneKey(r.phone ?? '')) cnicBySoft.set(softKey(r), c) }
  const out = new Map<string, Party>()
  for (const r of rows) {
    const c = digitsOnly(r.cnic ?? '') || cnicBySoft.get(softKey(r))
    const key = c ? 'c' + c : 'p' + softKey(r)
    const p = out.get(key)
    if (!p) out.set(key, { key, kind, name: r.name ?? '', phone: r.phone ?? '', cnic: r.cnic ?? '', address: r.address ?? '', photo: r.photo, cnicFront: r.front, cnicBack: r.back, vehicles: [r.f] })
    else {
      p.vehicles.push(r.f)
      p.name ||= r.name ?? ''; p.phone ||= r.phone ?? ''; p.cnic ||= r.cnic ?? ''; p.address ||= r.address ?? ''
      p.photo ||= r.photo; p.cnicFront ||= r.front; p.cnicBack ||= r.back
    }
  }
  return [...out.values()]
}

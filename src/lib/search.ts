import { asciiDigits, digitsOnly, fold, phoneKey } from './normalize'
import type { VehicleFin } from './finance'

export function searchVehicles(vehicles: VehicleFin[], q: string): VehicleFin[] {
  const f = fold(q)
  if (!f) return []
  const numeric = /^[\d\s+()-]+$/.test(asciiDigits(q).trim())
  const d = digitsOnly(q), phone = d.length >= 10 ? phoneKey(d) : d.replace(/^0+/, '')
  return vehicles.filter(({ v }) =>
    [v.reg_no, v.model, v.buyer_name, v.seller_name].some(x => x && fold(x).includes(f)) ||
    (numeric && phone.length >= 3 && [v.buyer_phone, v.seller_phone].some(x => x && phoneKey(x).includes(phone))))
}

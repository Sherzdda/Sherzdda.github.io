export type Entity = 'showrooms' | 'investors' | 'vehicles' | 'investor_txns' | 'collections' | 'expenses'
export const ENTITIES: Entity[] = ['showrooms', 'investors', 'vehicles', 'investor_txns', 'collections', 'expenses']

export interface Base { id: string; owner_id?: string; version: number; created_at: string; updated_at?: string; deleted_at?: string | null; rev?: number }
export interface Showroom extends Base { name: string; starting_cash: number }
export type SaleType = 'none' | 'cash' | 'installment'
export interface Vehicle extends Base {
  reg_no: string; model: string; purchase_date: string; purchase_price: number
  funding: 'own' | 'investor'; investor_id: string | null
  seller_name: string | null; seller_phone: string | null; seller_cnic: string | null; seller_address: string | null
  seller_photo: string | null; seller_cnic_front: string | null; seller_cnic_back: string | null
  sale_type: SaleType
  buyer_name: string | null; buyer_phone: string | null; buyer_cnic: string | null
  buyer_photo: string | null; buyer_cnic_front: string | null; buyer_cnic_back: string | null
  sale_date: string | null; sale_price: number | null; advance: number; monthly: number; months: number
  notes: string | null
}
export type Method = 'cash' | 'bank' | 'easypaisa' | 'jazzcash' | 'cheque'
export const METHODS: Method[] = ['cash', 'bank', 'easypaisa', 'jazzcash', 'cheque']
export interface Collection extends Base { vehicle_id: string; receipt_no: string; date: string; amount: number; method: Method; notes: string | null }
export interface Investor extends Base { name: string; phone: string | null; cnic: string | null; photo: string | null; share_pct: number; notes: string | null }
export interface InvestorTxn extends Base { investor_id: string; date: string; type: 'deposit' | 'withdraw'; amount: number; notes: string | null }
export const CATEGORIES = ['food', 'fuel', 'repair', 'showing', 'rent', 'bills', 'salary', 'docs', 'other'] as const
export type Category = (typeof CATEGORIES)[number]
export interface Expense extends Base { date: string; amount: number; category: Category; description: string | null; person: string | null; vehicle_id: string | null }

export interface Tables {
  showrooms: Showroom; investors: Investor; vehicles: Vehicle; investor_txns: InvestorTxn; collections: Collection; expenses: Expense
}
export type Dataset = { [K in Entity]: Tables[K][] }
export const PHOTO_FIELDS = ['photo', 'seller_photo', 'seller_cnic_front', 'seller_cnic_back', 'buyer_photo', 'buyer_cnic_front', 'buyer_cnic_back'] as const

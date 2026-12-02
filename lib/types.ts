export type JenisPaket =
  | 'Umrah Reguler 9 Hari'
  | 'Umrah Plus Turki'
  | 'Umrah Ramadhan'
  | 'Umrah Hemat'

export type Sumber = 'Referral' | 'Meta Ads' | 'Repeat Order'

export type Kategori = 'COLD' | 'WARM' | 'HOT'

export type Prioritas = 'Jadwal' | 'Harga' | 'Fasilitas'

export type Tahap =
  | 'Baru'
  | 'Dihubungi'
  | 'Negosiasi'
  | 'DP'
  | 'Closing'
  | 'Batal'

export type LeadField =
  | 'nama'
  | 'jenisPaket'
  | 'jumlahPax'
  | 'daerah'
  | 'prioritas'
  | 'keterangan'

export interface Lead {
  id: string
  nama: string
  /** Format 62xxx */
  noTelp: string
  /** ISO datetime */
  tanggalMasuk: string
  jenisPaket: JenisPaket | null
  jumlahPax: number | null
  daerah: string
  sumber: Sumber
  kategori: Kategori
  kategoriOverride: boolean
  kategoriOverrideReason?: string
  prioritas: Prioritas[]
  keterangan: string
  tahap: Tahap
  /** ISO datetime */
  followUpAt: string | null
  followUpNote?: string
  lastMessage: string
  /** ISO datetime */
  lastMessageAt: string
  lastMessageDirection: 'in' | 'out'
  unreadCount: number
  /** Fields that were filled automatically from chat */
  autoFields: LeadField[]
}

export type MessageStatus = 'sent' | 'delivered' | 'read'

export interface Message {
  id: string
  leadId: string
  direction: 'in' | 'out'
  text: string
  /** ISO datetime */
  createdAt: string
  status: MessageStatus
}

export interface FaqTemplate {
  id: string
  judul: string
  /** Supports {nama} and {paket} variables */
  jawaban: string
  keywords: string[]
  usageCount: number
}

export interface CategoryRule {
  id: string
  kategori: Kategori
  /** Human-readable condition */
  kondisi: string
  aktif: boolean
  jenis: 'default' | 'keyword'
  keyword?: string
}

export type ActivityType =
  | 'lead_masuk'
  | 'pesan_masuk'
  | 'pesan_keluar'
  | 'tahap'
  | 'kategori'
  | 'follow_up'
  | 'data'

export interface Activity {
  id: string
  leadId: string
  type: ActivityType
  description: string
  /** ISO datetime */
  createdAt: string
}

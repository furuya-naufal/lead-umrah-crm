import { findKeywords } from './smart-reply'
import type {
  CategoryRule,
  JenisPaket,
  Kategori,
  Lead,
  LeadField,
  Prioritas,
} from './types'

const RANK: Record<Kategori, number> = { COLD: 0, WARM: 1, HOT: 2 }

export interface ExtractedFields {
  nama?: string
  jenisPaket?: JenisPaket
  jumlahPax?: number
  daerah?: string
  prioritas: Prioritas[]
  requestKhusus: string[]
}

const SPECIAL_REQUESTS = [
  'hotel',
  'kamar',
  'kursi roda',
  'lantai',
  'lansia',
  'quad',
  'double',
  'triple',
  'dekat masjid',
]

const CITIES = [
  'jakarta', 'bekasi', 'bogor', 'depok', 'tangerang', 'bandung', 'surabaya',
  'semarang', 'yogyakarta', 'jogja', 'medan', 'makassar', 'palembang', 'malang', 'solo',
]

function titleCase(value: string) {
  return value.replace(/\b\w/g, (c) => c.toUpperCase())
}

export function extractFields(text: string): ExtractedFields {
  const lower = text.toLowerCase()
  const result: ExtractedFields = { prioritas: [], requestKhusus: [] }

  const nameMatch = lower.match(/(?:nama saya|nama sy|saya|sy)\s+(?:adalah\s+)?((?:ibu|bu|pak|bapak)\s+)?([a-z]{3,}(?:\s[a-z]{3,})?)/)
  if (nameMatch) {
    const candidate = nameMatch[2]
    const notNames = ['mau', 'minat', 'ingin', 'tanya', 'lihat', 'pikir', 'sudah', 'siapkan', 'dari', 'rencana']
    const firstWord = candidate.split(' ')[0]
    if (!notNames.includes(firstWord)) {
      const words = candidate.split(' ').filter((w) => !notNames.includes(w))
      result.nama = titleCase(`${nameMatch[1] ?? ''}${words.join(' ')}`.trim())
    }
  }

  if (/turki/.test(lower)) result.jenisPaket = 'Umrah Plus Turki'
  else if (/ramadhan|ramadan/.test(lower)) result.jenisPaket = 'Umrah Ramadhan'
  else if (/hemat|murah/.test(lower)) result.jenisPaket = 'Umrah Hemat'
  else if (/reguler|9 hari/.test(lower)) result.jenisPaket = 'Umrah Reguler 9 Hari'

  const paxMatch = lower.match(/(\d{1,3})\s*(?:org|orang|pax|jamaah|jemaah)/)
  if (paxMatch) result.jumlahPax = Number(paxMatch[1])

  const city = CITIES.find((c) => lower.includes(c))
  if (city) result.daerah = city === 'jogja' ? 'Yogyakarta' : titleCase(city)

  if (/jadwal|bulan|kapan|tanggal|berangkat/.test(lower)) result.prioritas.push('Jadwal')
  if (/harga|brp|berapa|biaya|murah|diskon/.test(lower)) result.prioritas.push('Harga')
  if (/hotel|fasilitas|kamar|makan|dekat|dkt/.test(lower)) result.prioritas.push('Fasilitas')

  result.requestKhusus = SPECIAL_REQUESTS.filter((r) => lower.includes(r))
  return result
}

export function baseCategory(
  lead: Pick<Lead, 'nama' | 'jenisPaket' | 'jumlahPax' | 'keterangan'>,
  hasSpecialRequest: boolean,
): Kategori {
  const complete = Boolean(lead.nama.trim() && lead.jenisPaket && lead.jumlahPax)
  if (!complete) return 'COLD'
  if (hasSpecialRequest || lead.keterangan.trim().length > 0) return 'HOT'
  return 'WARM'
}

export interface CategoryResult {
  kategori: Kategori
  reasons: string[]
}

export function computeCategory(
  lead: Pick<Lead, 'nama' | 'jenisPaket' | 'jumlahPax' | 'keterangan'>,
  message: string,
  rules: CategoryRule[],
  hasSpecialRequest: boolean,
): CategoryResult {
  const defaultsActive = rules.some((r) => r.jenis === 'default' && r.aktif)
  let kategori: Kategori = defaultsActive
    ? baseCategory(lead, hasSpecialRequest)
    : 'COLD'
  const reasons: string[] = [`Aturan dasar: ${kategori}`]

  for (const rule of rules) {
    if (rule.jenis !== 'keyword' || !rule.aktif || !rule.keyword) continue
    if (findKeywords(message, [rule.keyword]).length === 0) continue
    if (RANK[rule.kategori] > RANK[kategori]) {
      kategori = rule.kategori
      reasons.push(`Kata kunci "${rule.keyword}" → naik ke ${rule.kategori}`)
    }
  }
  return { kategori, reasons }
}

export function applyExtraction(
  lead: Lead,
  fields: ExtractedFields,
): { patch: Partial<Lead>; filled: LeadField[] } {
  const patch: Partial<Lead> = {}
  const filled: LeadField[] = []
  if (fields.nama && !lead.nama.trim()) {
    patch.nama = fields.nama
    filled.push('nama')
  }
  if (fields.jenisPaket && !lead.jenisPaket) {
    patch.jenisPaket = fields.jenisPaket
    filled.push('jenisPaket')
  }
  if (fields.jumlahPax && !lead.jumlahPax) {
    patch.jumlahPax = fields.jumlahPax
    filled.push('jumlahPax')
  }
  if (fields.daerah && !lead.daerah.trim()) {
    patch.daerah = fields.daerah
    filled.push('daerah')
  }
  const newPrio = fields.prioritas.filter((p) => !lead.prioritas.includes(p))
  if (newPrio.length) {
    patch.prioritas = [...lead.prioritas, ...newPrio]
    filled.push('prioritas')
  }
  if (fields.requestKhusus.length) {
    const note = `Request: ${fields.requestKhusus.join(', ')}`
    if (!lead.keterangan.includes(note)) {
      patch.keterangan = lead.keterangan ? `${lead.keterangan} ${note}` : note
      filled.push('keterangan')
    }
  }
  return { patch, filled }
}

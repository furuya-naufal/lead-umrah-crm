import type { JenisPaket, Prioritas, Sumber, Tahap } from './types'

export const STAGES: { tahap: Tahap; hint: string }[] = [
  { tahap: 'Baru', hint: 'Baru masuk, belum dibalas' },
  { tahap: 'Dihubungi', hint: 'Sudah dibalas / ditelepon' },
  { tahap: 'Negosiasi', hint: 'Diskusi paket, harga, jadwal' },
  { tahap: 'DP', hint: 'Sudah bayar uang muka' },
  { tahap: 'Closing', hint: 'Lunas, siap berangkat' },
  { tahap: 'Batal', hint: 'Tidak jadi berangkat' },
]

export const PAKET_OPTIONS: JenisPaket[] = [
  'Umrah Reguler 9 Hari',
  'Umrah Plus Turki',
  'Umrah Ramadhan',
  'Umrah Hemat',
]

export const SUMBER_OPTIONS: Sumber[] = ['Referral', 'Meta Ads', 'Repeat Order']

export const PRIORITAS_OPTIONS: Prioritas[] = ['Jadwal', 'Harga', 'Fasilitas']

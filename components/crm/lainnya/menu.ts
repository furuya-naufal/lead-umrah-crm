import { BellRing, MessageSquareText, Package, SlidersHorizontal, Smartphone, type LucideIcon } from 'lucide-react'

export type LainnyaMenuItem = {
  slug: string
  title: string
  description: string
  icon: LucideIcon
}

// Urutan tampil di halaman Lainnya. Tiap slug dikerjakan di sub-langkah 9b–9i.
export const LAINNYA_MENU: LainnyaMenuItem[] = [
  { slug: 'template', title: 'Template Smart Reply', description: 'Jawaban siap pakai + coba pesan', icon: MessageSquareText },
  { slug: 'aturan-kategori', title: 'Aturan Kategori', description: 'Kata kunci HOT & WARM', icon: SlidersHorizontal },
  { slug: 'pengaturan', title: 'Pengaturan follow-up', description: 'Hari & jam pengingat', icon: BellRing },
  { slug: 'paket', title: 'Jenis Paket', description: 'Tambah, ubah, nonaktifkan', icon: Package },
  { slug: 'simulator', title: 'Simulator pesan masuk', description: 'Mode demo, tanpa WhatsApp asli', icon: Smartphone },
]

export function findMenuItem(slug: string): LainnyaMenuItem | undefined {
  return LAINNYA_MENU.find((m) => m.slug === slug)
}

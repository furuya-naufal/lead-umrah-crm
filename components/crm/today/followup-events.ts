'use client'

// Penyegar lintas komponen: setelah agen mengubah follow-up (Selesai/Lewati/Tambah), badge Hari Ini
// di bottom nav langsung menghitung ulang — tidak menunggu Realtime (best-effort, lihat bug Sesi 5).

const EVENT = 'followups:changed'

export function notifyFollowUpsChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT))
}

export function onFollowUpsChanged(handler: () => void): () => void {
  window.addEventListener(EVENT, handler)
  return () => window.removeEventListener(EVENT, handler)
}

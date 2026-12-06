'use client'

// WRITE follow-up dari layar ke Route Handler (aturan 7). Setelah berhasil, pemanggil WAJIB
// memuat ulang datanya sendiri (jangan hanya menunggu Realtime) dan memanggil notifyFollowUpsChanged().

export type ActionResult = { ok: true } | { ok: false; message: string }

export const followUpActions = {
  async setStatus(followUpId: string, status: 'done' | 'skipped'): Promise<ActionResult> {
    try {
      const res = await fetch(`/api/follow-ups/${followUpId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (res.ok) return { ok: true }
      const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
      return { ok: false, message: data?.error?.message ?? 'Gagal menyimpan. Coba lagi.' }
    } catch {
      return { ok: false, message: 'Gagal menyimpan. Periksa internet Anda, lalu coba lagi.' }
    }
  },
}

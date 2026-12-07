'use client'

// WRITE pengaturan follow-up ke Route Handler (aturan 7). Setelah berhasil, pemanggil WAJIB reload() dan menunggunya.

export type ActionResult = { ok: true } | { ok: false; message: string }

export const settingsActions = {
  async update(body: { followup_days?: number[]; followup_time?: string }): Promise<ActionResult> {
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.ok) return { ok: true }
      const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
      return { ok: false, message: data?.error?.message ?? 'Gagal menyimpan. Coba lagi.' }
    } catch {
      return { ok: false, message: 'Gagal menyimpan. Periksa internet Anda, lalu coba lagi.' }
    }
  },
}

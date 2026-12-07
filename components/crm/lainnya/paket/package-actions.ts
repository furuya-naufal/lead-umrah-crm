'use client'

// WRITE Jenis Paket ke Route Handler (aturan 7). Setelah berhasil, pemanggil WAJIB reload() dan menunggunya.

export type ActionResult = { ok: true } | { ok: false; message: string }

async function send(url: string, method: 'POST' | 'PATCH', body: unknown): Promise<ActionResult> {
  try {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (res.ok) return { ok: true }
    const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
    return { ok: false, message: data?.error?.message ?? 'Gagal menyimpan. Coba lagi.' }
  } catch {
    return { ok: false, message: 'Gagal menyimpan. Periksa internet Anda, lalu coba lagi.' }
  }
}

export const packageActions = {
  create: (body: { nama: string; keywords: string[] }) => send('/api/packages', 'POST', body),
  update: (id: string, body: { nama?: string; keywords?: string[]; aktif?: boolean }) =>
    send(`/api/packages/${id}`, 'PATCH', body),
  move: (id: string, direction: 'up' | 'down') => send(`/api/packages/${id}`, 'PATCH', { move: direction }),
}

'use client'

// WRITE aturan kategori ke Route Handler (aturan 7). Setelah berhasil, pemanggil WAJIB reload() dan menunggunya.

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

export const ruleActions = {
  update: (id: string, body: { keywords?: string[]; aktif?: boolean }) => send(`/api/category-rules/${id}`, 'PATCH', body),
  create: (target: 'HOT' | 'WARM', keywords: string[]) =>
    send('/api/category-rules', 'POST', { target_kategori: target, keywords }),
}

'use client'

// Panggilan WRITE dari Chat ke Route Handler (aturan 7). Setelah berhasil, pemanggil WAJIB
// memanggil reload() dari useChat (jangan hanya menunggu Realtime — perbaikan bug dobel kirim).

export type ActionResult = { ok: true } | { ok: false; message: string }

async function patch(url: string, body: unknown): Promise<ActionResult> {
  try {
    const res = await fetch(url, {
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
}

export const leadActions = {
  setCategory: (leadId: string, kategori: string, alasan: string) =>
    patch(`/api/leads/${leadId}/category`, { kategori, alasan }),
  decideSaranHot: (leadId: string, saran: 'accept' | 'dismiss') => patch(`/api/leads/${leadId}/category`, { saran }),
  setStage: (leadId: string, tahap: string) => patch(`/api/leads/${leadId}/stage`, { tahap }),
}

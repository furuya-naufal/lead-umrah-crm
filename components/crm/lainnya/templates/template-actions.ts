'use client'

// WRITE template Smart Reply ke Route Handler (aturan 7). Setelah berhasil, pemanggil WAJIB
// memuat ulang daftar (reload) dan menunggunya.

export type ActionResult = { ok: true } | { ok: false; message: string }
export type TemplateSuggestion = { template_id: string; judul: string; jawaban: string; matched_keywords: string[] }
export type TryResult = { ok: true; suggestions: TemplateSuggestion[] } | { ok: false; message: string }

type TemplateBody = { judul: string; jawaban: string; keywords: string[] }

async function send(url: string, method: string, body?: unknown): Promise<Response | { networkError: true }> {
  try {
    return await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    return { networkError: true }
  }
}

async function toResult(res: Response | { networkError: true }): Promise<ActionResult> {
  if ('networkError' in res) return { ok: false, message: 'Gagal menyimpan. Periksa internet Anda, lalu coba lagi.' }
  if (res.ok) return { ok: true }
  const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
  return { ok: false, message: data?.error?.message ?? 'Gagal menyimpan. Coba lagi.' }
}

export const templateActions = {
  create: async (body: TemplateBody) => toResult(await send('/api/templates', 'POST', body)),
  update: async (id: string, body: Partial<TemplateBody> & { aktif?: boolean }) =>
    toResult(await send(`/api/templates/${id}`, 'PATCH', body)),
  remove: async (id: string) => toResult(await send(`/api/templates/${id}`, 'DELETE')),
  async tryMessage(pesan: string): Promise<TryResult> {
    const res = await send('/api/templates/test', 'POST', { pesan })
    if ('networkError' in res) return { ok: false, message: 'Gagal mencoba. Periksa internet Anda, lalu coba lagi.' }
    const data = (await res.json().catch(() => null)) as
      | { suggestions?: TemplateSuggestion[]; error?: { message?: string } }
      | null
    if (res.ok && data?.suggestions) return { ok: true, suggestions: data.suggestions }
    return { ok: false, message: data?.error?.message ?? 'Gagal mencoba. Coba lagi.' }
  },
}

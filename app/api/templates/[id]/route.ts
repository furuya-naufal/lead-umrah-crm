// PATCH /api/templates/:id — edit / nonaktifkan (#16) dan DELETE — hapus template (#17), Sesi 9b.
// Login → id → Zod → planTemplateUpdate() → UPDATE/DELETE lewat sesi login + RLS.
// Template milik agen lain (disembunyikan RLS) = 404. Hapus template: pesan lama aman,
// messages.template_id menjadi null (ON DELETE SET NULL).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import { planTemplateUpdate } from "@/lib/templates/planTemplate"
import { createClient } from "@/lib/supabase/server"

const patchSchema = z
  .object({
    judul: z.string().optional(),
    jawaban: z.string().optional(),
    keywords: z.array(z.string()).optional(),
    aktif: z.boolean().optional(),
  })
  .strict()

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id template tidak valid")

  const parsed = patchSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "Data template tidak valid")

  const plan = planTemplateUpdate(parsed.data)
  if (!plan.ok) return apiError(422, "invalid_template", plan.message)

  const { data, error } = await supabase
    .from("faq_templates")
    .update(plan.patch)
    .eq("id", id)
    .select("id, judul, jawaban, keywords, aktif, usage_count")
  if (error) {
    console.error("[templates] gagal mengubah", error)
    return apiError(500, "internal", "Gagal menyimpan template")
  }
  if (!data?.length) return apiError(404, "not_found", "Template tidak ditemukan")
  return Response.json(data[0])
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id template tidak valid")

  const { data, error } = await supabase.from("faq_templates").delete().eq("id", id).select("id")
  if (error) {
    console.error("[templates] gagal menghapus", error)
    return apiError(500, "internal", "Gagal menghapus template")
  }
  if (!data?.length) return apiError(404, "not_found", "Template tidak ditemukan")
  return Response.json({ id })
}

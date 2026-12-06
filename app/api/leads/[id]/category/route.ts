// PATCH /api/leads/:id/category — ubah kategori manual / terima-abaikan saran HOT (endpoint #8, Must).
// Body: { kategori, alasan } (manual) ATAU { saran: "accept" | "dismiss" }.
// "Kulit" saja: login → Zod → lead (RLS) → planCategoryChange() → UPDATE bersyarat → log activities.
// Aturan 2: WARM → HOT hanya lewat keputusan agen (endpoint ini), tidak pernah otomatis.
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import {
  KATEGORI_VALUES,
  MAX_REASON_LENGTH,
  planCategoryChange,
  type CategoryAction,
  type CategoryLead,
} from "@/lib/leads/planLeadChange"
import type { Json } from "@/lib/supabase/database.types"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z.union([
  z.object({ saran: z.enum(["accept", "dismiss"]) }).strict(),
  z.object({ kategori: z.enum(KATEGORI_VALUES), alasan: z.string().max(MAX_REASON_LENGTH * 2) }).strict(),
])

const ERRORS = {
  no_change: [422, "Kategori sudah sama. Pilih kategori yang berbeda."],
  invalid_reason: [400, "Alasan wajib diisi (3–200 huruf)."],
  no_suggestion: [422, "Tidak ada saran HOT yang menunggu untuk lead ini."],
} as const

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id lead tidak valid")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "Body harus { kategori, alasan } atau { saran: accept|dismiss }")
  const action: CategoryAction =
    "saran" in parsed.data
      ? { type: parsed.data.saran }
      : { type: "manual", kategori: parsed.data.kategori, alasan: parsed.data.alasan }

  const { data: lead, error: readError } = await supabase
    .from("leads")
    .select("kategori, kategori_saran, kategori_saran_alasan, kategori_saran_dismissed")
    .eq("id", id)
    .maybeSingle()
  if (readError) {
    console.error("[leads/category] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca lead")
  }
  if (!lead) return apiError(404, "not_found", "Lead tidak ditemukan")

  const plan = planCategoryChange(lead as CategoryLead, action)
  if (!plan.ok) {
    const [status, message] = ERRORS[plan.code]
    return apiError(status, plan.code, message)
  }

  // UPDATE bersyarat: lead harus masih seperti saat dibaca (mis. belum diubah pesan masuk).
  let update = supabase.from("leads").update(plan.patch).eq("id", id)
  if (plan.guard.kategori) update = update.eq("kategori", plan.guard.kategori)
  if (plan.guard.kategori_saran) update = update.eq("kategori_saran", plan.guard.kategori_saran)
  const { data: updated, error: updateError } = await update.select("id, kategori, kategori_override")
  if (updateError) {
    console.error("[leads/category] gagal mengubah", updateError)
    return apiError(500, "internal", "Gagal mengubah kategori")
  }
  if (!updated?.length) return apiError(409, "conflict", "Data lead baru saja berubah. Periksa lagi, lalu coba ulang.")

  const warnings: string[] = []
  const { error: logError } = await supabase
    .from("activities")
    .insert({ lead_id: id, type: plan.activity.type, payload: plan.activity.payload as unknown as NonNullable<Json> })
  if (logError) {
    console.error("[leads/category] gagal mencatat log", logError)
    warnings.push("activities")
  }

  return Response.json({ id, kategori: updated[0].kategori, kategori_override: updated[0].kategori_override, warnings })
}

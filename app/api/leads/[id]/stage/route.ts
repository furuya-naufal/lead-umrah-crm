// PATCH /api/leads/:id/stage — pindah tahap (endpoint #7, Must). Dipakai Chat (5d) & Pipeline (Sesi 7).
// Body: { tahap }. "Kulit" saja: login → Zod → lead (RLS) → planStageChange() → UPDATE bersyarat → log.
// Closing / Batal → follow-up pending dibatalkan oleh TRIGGER DB (keputusan 4 Des), bukan di sini.
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import { planStageChange, TAHAP_VALUES, type Tahap } from "@/lib/leads/planLeadChange"
import type { Json } from "@/lib/supabase/database.types"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z.object({ tahap: z.enum(TAHAP_VALUES) }).strict()

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id lead tidak valid")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", `tahap harus salah satu dari: ${TAHAP_VALUES.join(", ")}`)

  const { data: lead, error: readError } = await supabase.from("leads").select("tahap").eq("id", id).maybeSingle()
  if (readError) {
    console.error("[leads/stage] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca lead")
  }
  if (!lead) return apiError(404, "not_found", "Lead tidak ditemukan")

  const plan = planStageChange({ tahap: lead.tahap as Tahap }, parsed.data.tahap)
  if (!plan.ok) return apiError(422, "no_change", `Lead sudah di tahap ${lead.tahap}.`)

  // UPDATE bersyarat: tahap harus masih sama dengan saat dibaca.
  const { data: updated, error: updateError } = await supabase
    .from("leads")
    .update(plan.patch)
    .eq("id", id)
    .eq("tahap", plan.guard.tahap)
    .select("id, tahap")
  if (updateError) {
    console.error("[leads/stage] gagal mengubah", updateError)
    return apiError(500, "internal", "Gagal mengubah tahap")
  }
  if (!updated?.length) return apiError(409, "conflict", "Tahap lead baru saja berubah. Periksa lagi, lalu coba ulang.")

  const warnings: string[] = []
  const { error: logError } = await supabase
    .from("activities")
    .insert({ lead_id: id, type: plan.activity.type, payload: plan.activity.payload as unknown as NonNullable<Json> })
  if (logError) {
    console.error("[leads/stage] gagal mencatat log", logError)
    warnings.push("activities")
  }

  return Response.json({ id, tahap: updated[0].tahap, follow_ups_cancelled: plan.closesFollowUps, warnings })
}

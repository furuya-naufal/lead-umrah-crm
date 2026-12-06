// PATCH /api/follow-ups/:id — Selesai / Lewati (endpoint #14, Must, Sesi 6b).
// Body: { status: "done" | "skipped" }. "Kulit" saja: login → Zod → follow-up (RLS) →
// planFollowUpStatus() → UPDATE bersyarat (status masih pending) → log activities.
// Sistem hanya mengingatkan: tidak ada pesan yang dikirim (aturan 1).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import { planFollowUpStatus, type FollowUpKind, type FollowUpStatus } from "@/lib/followups/planFollowUp"
import type { Json } from "@/lib/supabase/database.types"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z.object({ status: z.enum(["done", "skipped"]) }).strict()

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id follow-up tidak valid")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "status harus done atau skipped")

  const { data: row, error: readError } = await supabase
    .from("follow_ups")
    .select("id, lead_id, status, kind, due_at, note")
    .eq("id", id)
    .maybeSingle()
  if (readError) {
    console.error("[follow-ups] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca follow-up")
  }
  if (!row) return apiError(404, "not_found", "Follow-up tidak ditemukan")

  const plan = planFollowUpStatus(
    { id: row.id, status: row.status as FollowUpStatus, kind: row.kind as FollowUpKind, due_at: row.due_at, note: row.note },
    parsed.data.status,
    new Date(),
  )
  if (!plan.ok) return apiError(409, "conflict", "Follow-up ini sudah tidak menunggu (sudah selesai, dilewati, atau dibatalkan).")

  // UPDATE bersyarat: status harus masih pending (mis. belum dibatalkan trigger / layar lain).
  const { data: updated, error: updateError } = await supabase
    .from("follow_ups")
    .update(plan.patch)
    .eq("id", id)
    .eq("status", plan.guard.status)
    .select("id, status, completed_at")
  if (updateError) {
    console.error("[follow-ups] gagal mengubah", updateError)
    return apiError(500, "internal", "Gagal mengubah follow-up")
  }
  if (!updated?.length) return apiError(409, "conflict", "Follow-up ini baru saja berubah. Muat ulang, lalu coba lagi.")

  const warnings: string[] = []
  const { error: logError } = await supabase.from("activities").insert({
    lead_id: row.lead_id,
    type: plan.activity.type,
    payload: plan.activity.payload as unknown as NonNullable<Json>,
  })
  if (logError) {
    console.error("[follow-ups] gagal mencatat log", logError)
    warnings.push("activities")
  }

  return Response.json({ id, status: updated[0].status, completed_at: updated[0].completed_at, warnings })
}

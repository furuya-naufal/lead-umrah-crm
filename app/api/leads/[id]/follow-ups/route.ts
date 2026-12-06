// POST /api/leads/:id/follow-ups — tambah follow-up manual (endpoint #13, Must, Sesi 6b).
// Body: { due_at (ISO dengan zona, mis. 2026-12-07T09:00:00+07:00), note? }.
// "Kulit" saja: login → Zod → lead (RLS) → planFollowUpCreate() → INSERT → log activities.
// Hanya pengingat; tidak mengirim pesan (aturan 1).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import { MAX_NOTE_LENGTH, planFollowUpCreate } from "@/lib/followups/planFollowUp"
import type { Json } from "@/lib/supabase/database.types"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z
  .object({ due_at: z.string().max(40), note: z.string().max(1000).nullish() })
  .strict()

const REFUSALS = {
  invalid_due_at: { status: 400, message: "Tanggal & jam tidak valid." },
  in_the_past: { status: 422, message: "Jadwal sudah lewat. Pilih waktu yang akan datang." },
  too_far: { status: 422, message: "Jadwal terlalu jauh (maksimal 365 hari ke depan)." },
  note_too_long: { status: 400, message: `Catatan maksimal ${MAX_NOTE_LENGTH} huruf.` },
  lead_closed: { status: 422, message: "Lead sudah Closing/Batal, tidak bisa menambah follow-up." },
} as const

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id lead tidak valid")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "Isi due_at (tanggal & jam) dan catatan (opsional) dengan benar.")

  const { data: lead, error: readError } = await supabase.from("leads").select("tahap").eq("id", id).maybeSingle()
  if (readError) {
    console.error("[follow-ups/create] gagal membaca lead", readError)
    return apiError(500, "internal", "Gagal membaca lead")
  }
  if (!lead) return apiError(404, "not_found", "Lead tidak ditemukan")

  const plan = planFollowUpCreate({ tahap: lead.tahap }, parsed.data, new Date())
  if (!plan.ok) {
    const r = REFUSALS[plan.code]
    return apiError(r.status, plan.code, r.message)
  }

  // user_id terisi otomatis dari sesi (default auth.uid()); FK gabungan (lead_id, user_id) + RLS
  // memastikan lead memang milik agen ini.
  const { data: created, error: insertError } = await supabase
    .from("follow_ups")
    .insert({ lead_id: id, ...plan.row })
    .select("id, due_at, kind, status, note")
    .single()
  if (insertError) {
    console.error("[follow-ups/create] gagal menyimpan", insertError)
    return apiError(500, "internal", "Gagal menyimpan follow-up")
  }

  const warnings: string[] = []
  const payload = { ...plan.activity.payload, follow_up_id: created.id }
  const { error: logError } = await supabase.from("activities").insert({
    lead_id: id,
    type: plan.activity.type,
    payload: payload as unknown as NonNullable<Json>,
  })
  if (logError) {
    console.error("[follow-ups/create] gagal mencatat log", logError)
    warnings.push("activities")
  }

  return Response.json({ follow_up: created, warnings }, { status: 201 })
}

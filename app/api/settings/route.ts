// PATCH /api/settings — hari & jam follow-up otomatis (endpoint #21, Must; Sesi 9h).
// Body: { followup_days?: number[], followup_time?: "HH:MM" }. Login → Zod → profil sendiri (RLS) →
// planSettingsUpdate() → UPDATE profiles. Trigger database membaca nilai ini saat lead BARU dibuat,
// jadi follow-up yang sudah terjadwal tidak berubah. Zona waktu tetap Asia/Jakarta.
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { normalizeTime, planSettingsUpdate } from "@/lib/followups/settings"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z
  .object({ followup_days: z.array(z.number()).optional(), followup_time: z.string().optional() })
  .strict()

export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const uid = auth?.claims?.sub
  if (!uid) return apiError(401, "unauthorized", "Silakan login dulu")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "followup_days harus daftar angka dan followup_time harus teks HH:MM")

  const { data: profile, error: readError } = await supabase
    .from("profiles")
    .select("followup_days, followup_time")
    .eq("id", uid)
    .maybeSingle()
  if (readError) {
    console.error("[settings] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca pengaturan")
  }
  if (!profile) return apiError(404, "not_found", "Profil tidak ditemukan")

  const plan = planSettingsUpdate(profile, parsed.data)
  if (!plan.ok) return apiError(422, plan.code, plan.message)

  const { data, error } = await supabase
    .from("profiles")
    .update(plan.patch)
    .eq("id", uid)
    .select("followup_days, followup_time")
  if (error) {
    console.error("[settings] gagal mengubah", error)
    return apiError(500, "internal", "Gagal menyimpan pengaturan")
  }
  if (!data?.length) return apiError(404, "not_found", "Profil tidak ditemukan")
  return Response.json({ followup_days: data[0].followup_days, followup_time: normalizeTime(data[0].followup_time) })
}

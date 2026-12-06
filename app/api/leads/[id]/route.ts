// PATCH /api/leads/:id — agen mengedit panel Data Lead (endpoint #6, Must; Sesi 5e).
// Body: HANYA kolom yang diubah agen (lihat planLeadEdit). "Kulit" saja:
// login → Zod → lead + aturan + paket (RLS) → planLeadEdit() → UPDATE bersyarat → log activities.
// ATURAN 3: kolom yang diubah → field_sources = "manual" (tidak pernah ditimpa ekstraksi otomatis).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import type { CategoryRule } from "@/lib/core/classifyLead"
import { LIMITS, planLeadEdit, PRIORITAS_VALUES, SUMBER_VALUES, type EditableLead } from "@/lib/leads/planLeadEdit"
import type { Database, Json } from "@/lib/supabase/database.types"
import { createClient } from "@/lib/supabase/server"

const text = (max: number) => z.string().max(max).nullable()

const bodySchema = z
  .object({
    nama: text(LIMITS.nama),
    package_id: z.uuid().nullable(),
    jumlah_pax: z.number().int().min(LIMITS.paxMin).max(LIMITS.paxMax).nullable(),
    daerah: text(LIMITS.daerah),
    sumber: z.enum(SUMBER_VALUES).nullable(),
    prioritas: z.array(z.enum(PRIORITAS_VALUES)).max(PRIORITAS_VALUES.length),
    request_khusus: text(LIMITS.request_khusus),
    keterangan: text(LIMITS.keterangan),
  })
  .partial()
  .strict()

const LEAD_COLUMNS =
  "nama, package_id, jumlah_pax, daerah, sumber, prioritas, request_khusus, keterangan, field_sources, " +
  "kategori, kategori_override, kategori_reason, kategori_saran, kategori_saran_alasan, kategori_saran_dismissed, updated_at"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id lead tidak valid")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return apiError(400, "invalid_input", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))
  }
  const edits = parsed.data

  const [lead, rules, packages] = await Promise.all([
    supabase.from("leads").select(LEAD_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("category_rules").select("nama, rule_type, target_kategori, config, priority, aktif"),
    supabase.from("packages").select("id, nama"),
  ])
  const readError = lead.error ?? rules.error ?? packages.error
  if (readError) {
    console.error("[leads/edit] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca data lead")
  }
  if (!lead.data) return apiError(404, "not_found", "Lead tidak ditemukan")

  // Jenis Paket harus milik agen (RLS hanya mengembalikan paket miliknya).
  const packageNames = Object.fromEntries((packages.data ?? []).map((p) => [p.id, p.nama]))
  if (edits.package_id && !(edits.package_id in packageNames)) {
    return apiError(400, "invalid_package", "Jenis Paket tidak ditemukan")
  }

  const current = lead.data as unknown as EditableLead & { updated_at: string }
  const plan = planLeadEdit(
    { ...current, field_sources: (current.field_sources ?? {}) as EditableLead["field_sources"] },
    edits,
    (rules.data ?? []).map((r) => ({ ...r, config: (r.config ?? {}) as CategoryRule["config"] })) as CategoryRule[],
    packageNames,
  )
  if (!plan.ok) return apiError(422, "no_change", "Tidak ada data yang berubah.")

  // UPDATE bersyarat: lead tidak boleh berubah di antara baca & tulis (mis. pesan masuk barusan).
  const { data: updated, error: updateError } = await supabase
    .from("leads")
    // field_sources (FieldSources) → kolom jsonb; kolom lain sudah cocok dengan tipe tabel.
    .update({ ...plan.patch, field_sources: plan.patch.field_sources as Json } as Database["public"]["Tables"]["leads"]["Update"])
    .eq("id", id)
    .eq("updated_at", current.updated_at)
    .select("id, kategori")
  if (updateError) {
    console.error("[leads/edit] gagal mengubah", updateError)
    return apiError(500, "internal", "Gagal menyimpan data lead")
  }
  if (!updated?.length) return apiError(409, "conflict", "Data lead baru saja berubah (mungkin ada pesan masuk). Coba simpan lagi.")

  const warnings: string[] = []
  const { error: logError } = await supabase
    .from("activities")
    .insert(plan.activities.map((a) => ({ lead_id: id, type: a.type, payload: a.payload as unknown as NonNullable<Json> })))
  if (logError) {
    console.error("[leads/edit] gagal mencatat log", logError)
    warnings.push("activities")
  }

  return Response.json({
    id,
    kategori: updated[0].kategori,
    changed: plan.activities.flatMap((a) => (a.type === "field_updated" ? [a.payload.field] : [])),
    warnings,
  })
}

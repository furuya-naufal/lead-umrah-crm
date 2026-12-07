// POST /api/leads — tambah lead manual (endpoint #5, Must; Sesi 9c).
// Body: { no_telp, nama?, package_id?, jumlah_pax?, daerah?, sumber?, prioritas?, request_khusus?, keterangan? }.
// "Kulit" saja: login → Zod → aturan + paket (RLS) → cek duplikat → planLeadCreate() → INSERT → log.
// Duplikat no_telp (per agen) → 409 + id lead lama. Trigger DB membuat follow-up 3/5/7 sendiri.
// Sistem tidak mengirim pesan apa pun (aturan 1).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import type { CategoryRule } from "@/lib/core/classifyLead"
import { leadFieldShape } from "@/lib/leads/leadFieldsSchema"
import { planLeadCreate } from "@/lib/leads/planLeadCreate"
import type { Database, Json } from "@/lib/supabase/database.types"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z
  .object({ no_telp: z.string().max(30) })
  .extend(z.object(leadFieldShape).partial().shape)
  .strict()

type Client = Awaited<ReturnType<typeof createClient>>

async function duplicateResponse(supabase: Client, noTelp: string) {
  const { data } = await supabase.from("leads").select("id, nama").eq("no_telp", noTelp).maybeSingle()
  const who = data?.nama ? ` (${data.nama})` : ""
  return Response.json(
    {
      error: { code: "duplicate", message: `Nomor ini sudah terdaftar sebagai lead${who}.` },
      existing_lead: data ? { id: data.id, nama: data.nama } : null,
    },
    { status: 409 },
  )
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return apiError(400, "invalid_input", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))
  }
  const input = parsed.data

  const [rules, packages] = await Promise.all([
    supabase.from("category_rules").select("nama, rule_type, target_kategori, config, priority, aktif"),
    supabase.from("packages").select("id"),
  ])
  const readError = rules.error ?? packages.error
  if (readError) {
    console.error("[leads/create] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca pengaturan")
  }
  // Jenis Paket harus milik agen (RLS hanya mengembalikan paket miliknya).
  if (input.package_id && !(packages.data ?? []).some((p) => p.id === input.package_id)) {
    return apiError(400, "invalid_package", "Jenis Paket tidak ditemukan")
  }

  const plan = planLeadCreate(
    input as Parameters<typeof planLeadCreate>[0],
    (rules.data ?? []).map((r) => ({ ...r, config: (r.config ?? {}) as CategoryRule["config"] })) as CategoryRule[],
  )
  if (!plan.ok) return apiError(422, plan.code, plan.message)

  // Pengecekan awal duplikat (penghemat kerja; yang menjamin adalah constraint UNIQUE (user_id, no_telp)).
  const { data: existing, error: dupError } = await supabase
    .from("leads")
    .select("id")
    .eq("no_telp", plan.insert.no_telp)
    .maybeSingle()
  if (dupError) {
    console.error("[leads/create] gagal cek duplikat", dupError)
    return apiError(500, "internal", "Gagal memeriksa nomor")
  }
  if (existing) return duplicateResponse(supabase, plan.insert.no_telp)

  const { data: created, error: insertError } = await supabase
    .from("leads")
    .insert({ ...plan.insert, field_sources: plan.insert.field_sources as Json } as Database["public"]["Tables"]["leads"]["Insert"])
    .select("id, kategori")
    .single()
  if (insertError) {
    if (insertError.code === "23505") return duplicateResponse(supabase, plan.insert.no_telp) // dibuat bersamaan
    console.error("[leads/create] gagal membuat", insertError)
    return apiError(500, "internal", "Gagal menyimpan lead")
  }

  const warnings: string[] = []
  const { error: logError } = await supabase
    .from("activities")
    .insert(plan.activities.map((a) => ({ lead_id: created.id, type: a.type, payload: a.payload as unknown as NonNullable<Json> })))
  if (logError) {
    console.error("[leads/create] gagal mencatat log", logError)
    warnings.push("activities")
  }

  return Response.json({ id: created.id, kategori: created.kategori, warnings }, { status: 201 })
}

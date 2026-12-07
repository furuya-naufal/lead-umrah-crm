// PATCH /api/packages/:id — ubah nama / alias / aktif, atau geser urutan (endpoint #22, Should; Sesi 9i).
// Body: { nama?, keywords?, aktif? } ATAU { move: "up" | "down" } (tidak boleh digabung).
// Login → id → Zod → paket milik agen (RLS) → plan murni → UPDATE. Tidak ada DELETE (paket hanya dinonaktifkan).
// Mengganti nama otomatis ikut ke semua lead (lead hanya menyimpan package_id).
// Keterbatasan: geser urutan = beberapa UPDATE tanpa transaksi; bila gagal di tengah, layar memuat ulang dari DB.
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import { planPackageMove, planPackageUpdate, type PackageRow } from "@/lib/packages/planPackage"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z
  .object({
    nama: z.string().optional(),
    keywords: z.array(z.string()).optional(),
    aktif: z.boolean().optional(),
    move: z.enum(["up", "down"]).optional(),
  })
  .strict()

const COLUMNS = "id, nama, urutan, aktif, keywords"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id paket tidak valid")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "Isi permintaan tidak valid")
  const { move, ...fields } = parsed.data
  if (move !== undefined && Object.values(fields).some((v) => v !== undefined)) {
    return apiError(400, "invalid_input", "Geser urutan tidak boleh digabung dengan perubahan lain")
  }

  const { data: all, error: readError } = await supabase.from("packages").select(COLUMNS)
  if (readError) {
    console.error("[packages] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca paket")
  }
  const existing = (all ?? []) as PackageRow[]
  const pkg = existing.find((p) => p.id === id)
  if (!pkg) return apiError(404, "not_found", "Paket tidak ditemukan")

  if (move !== undefined) {
    const plan = planPackageMove(existing, id, move)
    if (!plan.ok) return apiError(422, plan.code, plan.message)
    for (const u of plan.updates) {
      const { error } = await supabase.from("packages").update({ urutan: u.urutan }).eq("id", u.id)
      if (error) {
        console.error("[packages] gagal menggeser", error)
        return apiError(500, "internal", "Gagal menggeser urutan. Muat ulang lalu coba lagi.")
      }
    }
    return Response.json({ ok: true })
  }

  const plan = planPackageUpdate(pkg, fields, existing)
  if (!plan.ok) return apiError(plan.code === "duplicate" ? 409 : 422, plan.code, plan.message)

  const { data, error } = await supabase.from("packages").update(plan.patch).eq("id", id).select(COLUMNS)
  if (error) {
    if (error.code === "23505") return apiError(409, "duplicate", "Nama paket sudah dipakai paket lain.")
    console.error("[packages] gagal mengubah", error)
    return apiError(500, "internal", "Gagal menyimpan paket")
  }
  if (!data?.length) return apiError(404, "not_found", "Paket tidak ditemukan")
  return Response.json(data[0])
}

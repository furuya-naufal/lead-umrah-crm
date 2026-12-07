// POST /api/packages — tambah Jenis Paket (endpoint #22, Should; Sesi 9i).
// Body: { nama: string, keywords?: string[] }. Login → Zod → planPackageCreate() → INSERT lewat sesi login + RLS.
// Nama unik per agen: dicek di planPackageCreate, constraint UNIQUE DB (23505) jadi pengaman terakhir → 409.
// Paket tidak pernah dihapus (hanya dinonaktifkan lewat PATCH).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { planPackageCreate, type PackageRow } from "@/lib/packages/planPackage"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z.object({ nama: z.string(), keywords: z.array(z.string()).optional() }).strict()

const COLUMNS = "id, nama, urutan, aktif, keywords"

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "nama harus berupa teks dan keywords berupa daftar")

  const { data: existing, error: readError } = await supabase.from("packages").select(COLUMNS)
  if (readError) {
    console.error("[packages] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca paket")
  }

  const plan = planPackageCreate(parsed.data, (existing ?? []) as PackageRow[])
  if (!plan.ok) return apiError(plan.code === "duplicate" ? 409 : 422, plan.code, plan.message)

  const { data, error } = await supabase.from("packages").insert(plan.insert).select(COLUMNS).single()
  if (error) {
    if (error.code === "23505") return apiError(409, "duplicate", `Paket "${plan.insert.nama}" sudah ada.`)
    console.error("[packages] gagal membuat", error)
    return apiError(500, "internal", "Gagal menyimpan paket")
  }
  return Response.json(data, { status: 201 })
}

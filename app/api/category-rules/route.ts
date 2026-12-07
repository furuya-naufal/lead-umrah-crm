// POST /api/category-rules — buat aturan keyword HOT/WARM bila belum ada (endpoint #19, Should; Sesi 9g).
// Body: { target_kategori: "HOT" | "WARM", keywords: string[] }. Aturan bawaan normalnya sudah ada dari seed,
// jadi ini hanya jaring pengaman. Login → Zod → planRuleCreate() → INSERT lewat sesi login + RLS.
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { planRuleCreate, type RuleRow } from "@/lib/categoryRules/planRule"
import type { Json } from "@/lib/supabase/database.types"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z.object({ target_kategori: z.enum(["HOT", "WARM"]), keywords: z.array(z.string()) }).strict()

const RULE_COLUMNS = "id, nama, rule_type, target_kategori, config, priority, aktif"

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "target_kategori harus HOT atau WARM dan keywords berupa daftar")

  const { data: existing, error: readError } = await supabase.from("category_rules").select(RULE_COLUMNS)
  if (readError) {
    console.error("[category-rules] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca aturan")
  }

  const plan = planRuleCreate(parsed.data.target_kategori, parsed.data.keywords, (existing ?? []) as unknown as RuleRow[])
  if (!plan.ok) return apiError(plan.code === "duplicate" ? 409 : 422, plan.code, plan.message)

  const { data, error } = await supabase
    .from("category_rules")
    .insert({ ...plan.insert, config: plan.insert.config as unknown as Json } as never)
    .select(RULE_COLUMNS)
    .single()
  if (error) {
    console.error("[category-rules] gagal membuat", error)
    return apiError(500, "internal", "Gagal menyimpan aturan")
  }
  return Response.json(data, { status: 201 })
}

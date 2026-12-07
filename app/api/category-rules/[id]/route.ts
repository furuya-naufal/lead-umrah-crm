// PATCH /api/category-rules/:id — ubah kata kunci / nyalakan-matikan aturan (endpoint #20, Must; Sesi 9g).
// Body: { keywords?: string[], aktif?: boolean }. Login → id → Zod → aturan (RLS) → planRuleUpdate() → UPDATE.
// Berlaku untuk pesan masuk & edit lead BERIKUTNYA; kategori lead yang sudah ada tidak dihitung ulang.
// Aturan tidak bisa dihapus (hanya dimatikan).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import { planRuleUpdate, type RuleRow } from "@/lib/categoryRules/planRule"
import type { Json } from "@/lib/supabase/database.types"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z.object({ keywords: z.array(z.string()).optional(), aktif: z.boolean().optional() }).strict()

const RULE_COLUMNS = "id, nama, rule_type, target_kategori, config, priority, aktif"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id aturan tidak valid")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "keywords harus berupa daftar dan aktif harus true/false")

  const { data: rule, error: readError } = await supabase.from("category_rules").select(RULE_COLUMNS).eq("id", id).maybeSingle()
  if (readError) {
    console.error("[category-rules] gagal membaca", readError)
    return apiError(500, "internal", "Gagal membaca aturan")
  }
  if (!rule) return apiError(404, "not_found", "Aturan tidak ditemukan")

  const plan = planRuleUpdate(rule as unknown as RuleRow, parsed.data)
  if (!plan.ok) return apiError(422, plan.code, plan.message)

  const { data, error } = await supabase
    .from("category_rules")
    .update({ ...plan.patch, ...(plan.patch.config ? { config: plan.patch.config as unknown as Json } : {}) } as never)
    .eq("id", id)
    .select(RULE_COLUMNS)
  if (error) {
    console.error("[category-rules] gagal mengubah", error)
    return apiError(500, "internal", "Gagal menyimpan aturan")
  }
  if (!data?.length) return apiError(404, "not_found", "Aturan tidak ditemukan")
  return Response.json(data[0])
}

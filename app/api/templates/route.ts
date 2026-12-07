// POST /api/templates — buat template Smart Reply (endpoint #15, Must, Sesi 9b).
// Body: { judul, jawaban, keywords[] }. "Kulit" saja: login → Zod (bentuk) → planTemplateCreate()
// (aturan isi) → INSERT lewat sesi login + RLS (user_id terisi default auth.uid()).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { planTemplateCreate } from "@/lib/templates/planTemplate"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z
  .object({ judul: z.string(), jawaban: z.string(), keywords: z.array(z.string()) })
  .strict()

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", "Isi judul, jawaban, dan kata kunci dengan benar")

  const plan = planTemplateCreate(parsed.data)
  if (!plan.ok) return apiError(422, "invalid_template", plan.message)

  const { data, error } = await supabase
    .from("faq_templates")
    .insert(plan.insert)
    .select("id, judul, jawaban, keywords, aktif, usage_count")
    .single()
  if (error) {
    console.error("[templates] gagal membuat", error)
    return apiError(500, "internal", "Gagal menyimpan template")
  }
  return Response.json(data, { status: 201 })
}

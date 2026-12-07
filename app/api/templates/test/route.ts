// POST /api/templates/test — kotak "Coba pesan" (endpoint #18, Must, Sesi 9b).
// Body: { pesan }. Template aktif milik agen (RLS) → tryMessage() (matcher V2, maks 3).
// Tidak menyimpan apa pun dan TIDAK mengirim pesan (aturan 1).
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { MAX_TRY_MESSAGE, tryMessage } from "@/lib/templates/planTemplate"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z.object({ pesan: z.string().max(MAX_TRY_MESSAGE) }).strict()

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return apiError(400, "invalid_input", `Pesan maksimal ${MAX_TRY_MESSAGE} huruf`)

  const { data: templates, error } = await supabase
    .from("faq_templates")
    .select("id, judul, jawaban, keywords, aktif, usage_count")
    .eq("aktif", true)
    // Urutan asli (dipakai matcher saat skor & usage_count seri) = urutan dibuat, sama dengan Chat.
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
  if (error) {
    console.error("[templates/test] gagal", error)
    return apiError(500, "internal", "Gagal memuat template")
  }

  const suggestions = tryMessage(parsed.data.pesan, templates ?? [])
  return Response.json({
    suggestions: suggestions.map((s) => ({
      template_id: s.templateId,
      judul: s.judul,
      jawaban: s.jawaban,
      matched_keywords: s.matchedKeywords,
      score: s.score,
    })),
  })
}

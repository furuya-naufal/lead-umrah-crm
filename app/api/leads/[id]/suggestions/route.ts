// GET /api/leads/:id/suggestions — saran Smart Reply (endpoint #10, Must).
// "Kulit" saja: login → lead milik agen (RLS) → pesan terakhir + template aktif → buildSuggestions()
// (matchTemplates V2, maks 3). Tidak menyimpan apa pun & TIDAK mengirim pesan (aturan 1).
import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import { createClient } from "@/lib/supabase/server"
import { buildSuggestions } from "@/lib/suggestions"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id lead tidak valid")

  const [lead, last, templates] = await Promise.all([
    supabase.from("leads").select("id").eq("id", id).maybeSingle(),
    supabase
      .from("messages")
      .select("id, direction, body, raw")
      .eq("lead_id", id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("faq_templates")
      .select("id, judul, jawaban, keywords, aktif, usage_count")
      .eq("aktif", true)
      // Urutan asli (dipakai matcher saat skor & usage_count seri) = urutan dibuat.
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  ])

  const error = lead.error ?? last.error ?? templates.error
  if (error) {
    console.error("[suggestions] gagal", error)
    return apiError(500, "internal", "Gagal memuat saran balasan")
  }
  // RLS menyembunyikan lead milik agen lain → sama dengan tidak ada (404).
  if (!lead.data) return apiError(404, "not_found", "Lead tidak ditemukan")

  const result = buildSuggestions(last.data, templates.data ?? [])
  return Response.json({
    message_id: result.messageId,
    suggestions: result.suggestions.map((s) => ({
      template_id: s.templateId,
      judul: s.judul,
      jawaban: s.jawaban,
      matched_keywords: s.matchedKeywords,
      score: s.score,
    })),
  })
}

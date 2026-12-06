// POST /api/leads/:id/read — tandai chat sudah dibaca (endpoint #9, Must).
// "Kulit" saja: login → id valid → unread_count = 0 lewat sesi login (RLS: hanya lead milik agen).
// Tidak dicatat di activities (bukan perubahan data lead yang berarti).
import { apiError } from "@/lib/api/errors"
import { isUuid } from "@/lib/chat"
import { createClient } from "@/lib/supabase/server"

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const { id } = await params
  if (!isUuid(id)) return apiError(400, "invalid_input", "id lead tidak valid")

  const { data, error } = await supabase
    .from("leads")
    .update({ unread_count: 0 })
    .eq("id", id)
    .select("id")
    .maybeSingle()
  if (error) {
    console.error("[leads/read] gagal", error)
    return apiError(500, "internal", "Gagal menandai chat sudah dibaca")
  }
  // RLS menyembunyikan lead milik agen lain → sama dengan tidak ada (404).
  if (!data) return apiError(404, "not_found", "Lead tidak ditemukan")

  return Response.json({ id: data.id, unread_count: 0 })
}

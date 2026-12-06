// POST /api/messages/send — agen kirim balasan (endpoint #11, Must).
// ATURAN 1: endpoint ini hanya dipanggil saat agen menekan Kirim. Tidak ada kirim otomatis.
// "Kulit" saja: login → validasi Zod → sendMessage() (cek 24 jam, WabaClient mock/live,
// Baru→Dihubungi, usage_count+1, activities). Memakai sesi login agen (RLS), bukan service role.
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { MAX_BODY_LENGTH } from "@/lib/messages/planSend"
import { sendMessage } from "@/lib/messages/sendMessage"
import { createSupabaseSendStore } from "@/lib/messages/supabaseSendStore"
import { createClient } from "@/lib/supabase/server"
import { createWabaClient } from "@/lib/waba/client"

const bodySchema = z.object({
  lead_id: z.uuid(),
  body: z.string().trim().min(1, "pesan kosong").max(MAX_BODY_LENGTH),
  template_id: z.uuid().nullish(),
})

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  const json = await request.json().catch(() => null)
  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    return apiError(400, "invalid_input", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))
  }

  try {
    const result = await sendMessage(
      { leadId: parsed.data.lead_id, body: parsed.data.body, templateId: parsed.data.template_id },
      { store: createSupabaseSendStore(supabase), getWaba: () => createWabaClient() },
    )
    if (!result.ok) return apiError(result.status, result.code, result.message)
    return Response.json(
      {
        message_id: result.messageId,
        wa_message_id: result.waMessageId,
        status: "sent",
        stage_changed: result.stageChanged,
        template_id: result.templateId,
        warnings: result.warnings,
      },
      { status: 201 },
    )
  } catch (error) {
    console.error("[messages/send] gagal", error)
    return apiError(500, "internal", "Gagal mengirim pesan")
  }
}

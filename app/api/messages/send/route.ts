// POST /api/messages/send — agen kirim balasan (endpoint #11, Must).
// ATURAN 1: endpoint ini hanya dipanggil saat agen menekan Kirim. Tidak ada kirim otomatis.
// "Kulit" saja: login → validasi Zod → sendMessage() (cek 24 jam, WabaClient mock/live,
// Baru→Dihubungi, usage_count+1, activities). Memakai sesi login agen (RLS), bukan service role.
// Sesi 10b: lead simulasi + WABA_MODE=mock → centang delivered/read palsu lewat after() SETELAH
// respons terkirim (agen tidak menunggu). Client Supabase dibuat sekali di awal request dan dipakai
// ulang di after(): Next 16 mengizinkan membaca cookie di after() pada Route Handler; menulis cookie
// sesudah respons tidak mungkin, tapi setAll di lib/supabase/server.ts sudah aman (try/catch) dan
// sesi sudah disegarkan getClaims() sebelum respons.
import { after } from "next/server"
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { MAX_BODY_LENGTH } from "@/lib/messages/planSend"
import { sendMessage } from "@/lib/messages/sendMessage"
import { simulateStatuses, shouldSimulateStatuses } from "@/lib/messages/simulateStatuses"
import { createSupabaseSendStore } from "@/lib/messages/supabaseSendStore"
import { createSupabaseStatusStore, findSimAccount } from "@/lib/messages/supabaseStatusStore"
import { createClient } from "@/lib/supabase/server"
import { createWabaClient, getWabaMode } from "@/lib/waba/client"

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

    const simulateStatus = shouldSimulateStatuses(result.isSimulated, getWabaMode())
    if (simulateStatus) {
      const { waMessageId, recipient, waAccountId } = result
      after(async () => {
        try {
          const account = await findSimAccount(supabase, waAccountId)
          if (!account) {
            console.warn("[messages/send] status simulasi dilewati: akun WABA tidak ditemukan", { waMessageId })
            return
          }
          const outcomes = await simulateStatuses(
            { waMessageId, recipient, account },
            { store: createSupabaseStatusStore(supabase) },
          )
          console.log("[messages/send] status simulasi", waMessageId, outcomes.map((o) => o.result).join(" → "))
        } catch (error) {
          console.error("[messages/send] status simulasi gagal", { waMessageId, error })
        }
      })
    }

    return Response.json(
      {
        message_id: result.messageId,
        wa_message_id: result.waMessageId,
        status: "sent",
        stage_changed: result.stageChanged,
        template_id: result.templateId,
        warnings: result.warnings,
        /** true → centang delivered/read palsu menyusul (±5 dtk); layar boleh memuat ulang sekali. */
        simulated_status: simulateStatus,
      },
      { status: 201 },
    )
  } catch (error) {
    console.error("[messages/send] gagal", error)
    return apiError(500, "internal", "Gagal mengirim pesan")
  }
}

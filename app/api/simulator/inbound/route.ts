// POST /api/simulator/inbound — simulasi pesan masuk (endpoint #3, Must).
// "Kulit" saja: validasi → bentuk payload format Meta → processInbound() (jalur yang sama dengan webhook).
// Wajib login. phone_number_id diambil dari wa_accounts MILIK user yang login (lewat RLS),
// jadi user tidak bisa menyuntik pesan ke akun agen lain walau processInbound memakai service role.
import { z } from "zod"

import { apiError } from "@/lib/api/errors"
import { InboundError, processInbound } from "@/lib/inbound/processInbound"
import { createSupabaseInboundStore } from "@/lib/inbound/supabaseStore"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { buildSimulatedPayload, normalizePhone } from "@/lib/waba/payload"

const bodySchema = z
  .object({
    no_telp: z.string().trim().min(1).max(30),
    nama: z.string().trim().max(80).optional(),
    teks: z.string().max(4096).optional(),
    tipe: z.enum(["text", "audio", "image"]).default("text"),
  })
  .refine((b) => b.tipe !== "text" || (b.teks ?? "").trim() !== "", {
    message: "teks wajib diisi untuk tipe text",
    path: ["teks"],
  })

export async function POST(request: Request) {
  // 1. Login (proxy.ts sudah menolak, ini lapisan kedua).
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return apiError(401, "unauthorized", "Silakan login dulu")

  // 2. Validasi body.
  const json = await request.json().catch(() => null)
  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    return apiError(400, "invalid_input", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))
  }
  const from = normalizePhone(parsed.data.no_telp)
  if (!from) return apiError(400, "invalid_phone", "Nomor HP tidak valid (contoh: 081200000001)")

  // 3. Akun WABA milik user yang login (RLS).
  const { data: account, error: accountError } = await supabase
    .from("wa_accounts")
    .select("phone_number_id, display_phone, waba_id")
    .order("is_sandbox", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (accountError) return apiError(500, "internal", "Gagal membaca akun WhatsApp")
  if (!account) return apiError(422, "no_wa_account", "Akun ini belum punya nomor WhatsApp (sandbox). Jalankan Reset data demo.")

  // 4. Payload format Meta → processInbound (service role).
  const payload = buildSimulatedPayload({
    phoneNumberId: account.phone_number_id,
    displayPhone: account.display_phone ?? "",
    wabaId: account.waba_id ?? "",
    from,
    nama: parsed.data.nama,
    tipe: parsed.data.tipe,
    teks: parsed.data.teks,
    waMessageId: `wamid.SIM_${crypto.randomUUID()}`,
    sentAt: new Date(),
  })

  try {
    const result = await processInbound(payload, { isSimulated: true }, createSupabaseInboundStore(createAdminClient()))
    const outcome = result.ok ? result.results[0] : undefined
    if (!outcome || outcome.status !== "processed") {
      console.error("[simulator] pesan tidak diproses", result)
      return apiError(500, "internal", "Pesan simulasi tidak diproses")
    }
    return Response.json(
      { lead_id: outcome.leadId, is_new_lead: outcome.isNewLead, message_id: outcome.messageId, wa_message_id: outcome.waMessageId },
      { status: 201 },
    )
  } catch (error) {
    console.error("[simulator] gagal", error instanceof InboundError ? { message: error.message, cause: error.cause } : error)
    return apiError(500, "internal", "Gagal memproses pesan simulasi")
  }
}

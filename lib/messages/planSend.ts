// Rencana kirim balasan agen (endpoint #11, Sesi 5c) — fungsi murni (tanpa DB, tanpa jaringan).
// Desain 3b:
//   - ATURAN 1: dipanggil HANYA saat agen menekan Kirim. Tidak ada kirim otomatis.
//   - Jendela 24 jam WABA: balasan bebas hanya boleh ≤ 24 jam sejak pesan terakhir calon jamaah
//     (`last_inbound_at`). Di luar itu → tolak (422 `outside_window`) + tombol "Buka di WhatsApp".
//   - Lead simulasi (`is_simulated`) TIDAK PERNAH memanggil Meta (aturan 4).
//   - Balasan pertama: tahap Baru → Dihubungi (otomatis) + log.

export const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000

/** Batas panjang teks WhatsApp. */
export const MAX_BODY_LENGTH = 4096

export type Tahap = "Baru" | "Dihubungi" | "Negosiasi" | "DP" | "Closing" | "Batal"

/** true jika `now` masih ≤ 24 jam setelah pesan masuk terakhir. Belum pernah ada pesan masuk → false. */
export function isWithinReplyWindow(lastInboundAt: string | null, now: Date): boolean {
  if (!lastInboundAt) return false
  const last = Date.parse(lastInboundAt)
  if (Number.isNaN(last)) return false
  return now.getTime() - last <= REPLY_WINDOW_MS
}

export type SendableLead = {
  tahap: Tahap
  last_inbound_at: string | null
  is_simulated: boolean
}

export type SendPlan =
  | { ok: false; code: "empty_body" | "body_too_long" | "outside_window" }
  | {
      ok: true
      body: string
      /** false = lead simulasi → tidak memanggil WabaClient sama sekali. */
      callWaba: boolean
      /** Tahap yang perlu dipindah (balasan pertama), atau null. */
      stageChange: { from: "Baru"; to: "Dihubungi" } | null
    }

export function planSend(lead: SendableLead, rawBody: string, now: Date): SendPlan {
  const body = rawBody.trim()
  if (body === "") return { ok: false, code: "empty_body" }
  if (body.length > MAX_BODY_LENGTH) return { ok: false, code: "body_too_long" }
  if (!isWithinReplyWindow(lead.last_inbound_at, now)) return { ok: false, code: "outside_window" }
  return {
    ok: true,
    body,
    callWaba: !lead.is_simulated,
    stageChange: lead.tahap === "Baru" ? { from: "Baru", to: "Dihubungi" } : null,
  }
}

export type SendActivity =
  | { type: "message_out"; payload: { message_id: string; template_id: string | null; is_simulated: boolean } }
  | { type: "stage_changed"; payload: { from: "Baru"; to: "Dihubungi"; by: "system"; reason: string } }

/**
 * Log setelah pesan tersimpan. `stageApplied` = update tahap benar-benar terjadi di DB
 * (update bersyarat `tahap = 'Baru'`, jadi dua kiriman bersamaan tidak membuat log ganda).
 */
export function buildSendActivities(input: {
  messageId: string
  templateId: string | null
  isSimulated: boolean
  stageApplied: boolean
}): SendActivity[] {
  const activities: SendActivity[] = [
    {
      type: "message_out",
      payload: { message_id: input.messageId, template_id: input.templateId, is_simulated: input.isSimulated },
    },
  ]
  if (input.stageApplied) {
    activities.push({
      type: "stage_changed",
      payload: { from: "Baru", to: "Dihubungi", by: "system", reason: "Balasan pertama agen" },
    })
  }
  return activities
}

/**
 * Tautan "Buka di WhatsApp" (wa.me) untuk di luar 24 jam: chat dari WA agen sendiri.
 * Teks draf ikut terisi bila ada.
 */
export function waMeLink(noTelp: string, text?: string): string {
  const digits = noTelp.replace(/\D/g, "")
  const draft = text?.trim()
  return draft ? `https://wa.me/${digits}?text=${encodeURIComponent(draft)}` : `https://wa.me/${digits}`
}

// processStatuses() — terapkan `statuses[]` webhook Meta ke kolom messages.status (Sesi 10b).
// Dipakai mode mock (centang palsu lewat after() di POST /api/messages/send) dan nanti
// webhook mode live. Akses DB lewat interface StatusStore supaya bisa dites tanpa DB
// (pola sama dengan processInbound/InboundStore dan sendMessage/SendStore).
//
// Aturan naik/turun status ada di planStatusUpdate (murni). Di sini: cari pesan → rencana →
// UPDATE BERSYARAT (status di DB harus masih sama dengan yang dibaca). Jika status keburu
// berubah (mis. "read" dan "delivered" datang bersamaan), baca ulang lalu rencanakan lagi,
// sehingga status tidak pernah turun.

import type { InboundStatus } from "@/lib/waba/payload"
import { planStatusUpdate, type MessageStatus, type StatusSkipReason, type WebhookStatus } from "./planStatusUpdate"

export type StoredMessageStatus = { id: string; status: MessageStatus }

export interface StatusStore {
  /** Pesan dengan wa_message_id ini (unik), atau null jika tidak ada / bukan milik agen (RLS). */
  findMessage(waMessageId: string): Promise<StoredMessageStatus | null>
  /** UPDATE status = `to` HANYA jika status masih `from`. true jika satu baris berubah. */
  updateStatus(messageId: string, from: MessageStatus, to: WebhookStatus): Promise<boolean>
}

export type StatusOutcome =
  | { waMessageId: string; result: "updated"; from: MessageStatus; to: WebhookStatus }
  | { waMessageId: string; result: "skipped"; status: MessageStatus; reason: StatusSkipReason }
  | { waMessageId: string; result: "not_found" }
  /** Status terus berubah selama percobaan (sangat jarang). */
  | { waMessageId: string; result: "conflict" }
  | { waMessageId: string; result: "error"; message: string }

/** Berapa kali baca-rencana-tulis dicoba untuk satu status sebelum menyerah. */
export const MAX_ATTEMPTS = 3

async function applyOne(s: InboundStatus, store: StatusStore): Promise<StatusOutcome> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const msg = await store.findMessage(s.waMessageId)
    if (!msg) return { waMessageId: s.waMessageId, result: "not_found" }

    const plan = planStatusUpdate(msg.status, s.status)
    if (plan.action === "skip") {
      return { waMessageId: s.waMessageId, result: "skipped", status: msg.status, reason: plan.reason }
    }
    if (await store.updateStatus(msg.id, msg.status, plan.to)) {
      return { waMessageId: s.waMessageId, result: "updated", from: msg.status, to: plan.to }
    }
    // 0 baris berubah → status di DB keburu berubah; ulangi dengan data terbaru.
  }
  return { waMessageId: s.waMessageId, result: "conflict" }
}

/**
 * Proses status satu per satu sesuai urutan payload. Satu status gagal (error DB) tidak
 * menghentikan status lain; hasilnya dilaporkan sebagai `error`.
 */
export async function processStatuses(statuses: InboundStatus[], store: StatusStore): Promise<StatusOutcome[]> {
  const outcomes: StatusOutcome[] = []
  for (const s of statuses) {
    try {
      outcomes.push(await applyOne(s, store))
    } catch (error) {
      outcomes.push({
        waMessageId: s.waMessageId,
        result: "error",
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return outcomes
}

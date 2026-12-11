// Aturan perubahan status pesan keluar dari `statuses[]` webhook Meta (Sesi 10b).
// Fungsi murni: tanpa akses DB. Dipakai processStatuses() (10b-2) untuk mode mock
// (status palsu lewat after()) maupun webhook mode live nanti.
//
// Aturan: status HANYA NAIK  sent → delivered → read  (boleh melompat sent → read).
// `failed` hanya dari `sent` (pesan yang sudah sampai/dibaca tidak bisa jadi gagal), dan
// `failed` adalah status akhir. Pesan masuk (`received`) tidak pernah diubah.

import type { Database } from "@/lib/supabase/database.types"

export type MessageStatus = Database["public"]["Enums"]["message_status"]
/** Status yang bisa dikirim Meta di `statuses[]`. */
export type WebhookStatus = Exclude<MessageStatus, "received">

export type StatusSkipReason =
  /** Pesan masuk dari calon jamaah: tidak punya status kirim. */
  | "inbound"
  /** Status sama dengan yang tersimpan (mis. webhook dikirim ulang). */
  | "same"
  /** Status lebih rendah dari yang tersimpan (mis. "delivered" datang setelah "read"). */
  | "downgrade"
  /** Pesan sudah `failed` (status akhir). */
  | "final"
  /** `failed` untuk pesan yang sudah sampai/dibaca. */
  | "failed_too_late"

export type StatusPlan = { action: "update"; to: WebhookStatus } | { action: "skip"; reason: StatusSkipReason }

const RANK: Record<Exclude<WebhookStatus, "failed">, number> = { sent: 1, delivered: 2, read: 3 }

export function planStatusUpdate(current: MessageStatus, next: WebhookStatus): StatusPlan {
  if (current === "received") return { action: "skip", reason: "inbound" }
  if (current === next) return { action: "skip", reason: "same" }
  if (current === "failed") return { action: "skip", reason: "final" }

  if (next === "failed") {
    return current === "sent" ? { action: "update", to: "failed" } : { action: "skip", reason: "failed_too_late" }
  }

  return RANK[next] > RANK[current] ? { action: "update", to: next } : { action: "skip", reason: "downgrade" }
}

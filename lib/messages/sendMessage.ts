// sendMessage() — alur kirim balasan agen (endpoint #11, Sesi 5c).
// Akses DB lewat interface SendStore (implementasi Supabase memakai SESI LOGIN agen + RLS,
// bukan service role), supaya alurnya bisa dites tanpa DB — termasuk aturan 4:
// lead simulasi TIDAK PERNAH memanggil WabaClient.
//
// Urutan: lead (RLS) → planSend (24 jam) → [WabaClient jika lead asli] → simpan pesan
//   → Baru→Dihubungi (update bersyarat) → last_message_at → usage_count+1 → activities.
// Setelah pesan tersimpan, kegagalan langkah berikutnya TIDAK membatalkan kiriman
// (pesan sudah terkirim/tersimpan); dicatat sebagai `warnings` + console.error.

import type { WabaClient } from "@/lib/waba/client"
import { buildSendActivities, planSend, type SendActivity, type Tahap } from "./planSend"

export type SendLead = {
  id: string
  tahap: Tahap
  last_inbound_at: string | null
  is_simulated: boolean
  no_telp: string
  wa_account_id: string | null
}

export type NewOutboundMessage = {
  lead_id: string
  direction: "out"
  body: string
  wa_message_id: string
  status: "sent"
  is_simulated: boolean
  template_id: string | null
  created_at: string
}

export interface SendStore {
  getLead(leadId: string): Promise<SendLead | null>
  /** Template milik agen (RLS). null = tidak ada / bukan miliknya. */
  getTemplate(templateId: string): Promise<{ id: string; usage_count: number } | null>
  /** phone_number_id akun WABA lead (atau akun pertama milik agen). */
  getPhoneNumberId(waAccountId: string | null): Promise<string | null>
  insertMessage(row: NewOutboundMessage): Promise<{ id: string }>
  /** UPDATE tahap = 'Dihubungi' WHERE tahap = 'Baru'. true = benar-benar berubah. */
  advanceStageToDihubungi(leadId: string): Promise<boolean>
  touchLead(leadId: string, at: string): Promise<void>
  /** Baca-lalu-tulis (keterbatasan: bisa kurang 1 jika bersamaan). */
  setTemplateUsage(templateId: string, usageCount: number): Promise<void>
  insertActivities(leadId: string, activities: SendActivity[]): Promise<void>
}

export type SendInput = { leadId: string; body: string; templateId?: string | null }

export type SendDeps = {
  store: SendStore
  /** Dibuat hanya jika perlu (lead asli), supaya lead simulasi tidak pernah menyentuh WabaClient. */
  getWaba: () => WabaClient
  now?: () => Date
  newId?: () => string
}

export type SendResult =
  | {
      ok: false
      status: 400 | 404 | 422 | 502
      code: "empty_body" | "body_too_long" | "not_found" | "outside_window" | "no_wa_account" | "send_failed"
      message: string
    }
  | {
      ok: true
      messageId: string
      waMessageId: string
      stageChanged: boolean
      templateId: string | null
      warnings: string[]
      /** Untuk centang palsu (Sesi 10b): hanya lead simulasi + mode mock. */
      isSimulated: boolean
      /** Nomor calon jamaah (62xxx) & akun WABA lead → dipakai payload status simulasi. */
      recipient: string
      waAccountId: string | null
    }

const MESSAGES = {
  empty_body: "Pesan kosong tidak bisa dikirim",
  body_too_long: "Pesan terlalu panjang (maks 4096 karakter)",
  outside_window:
    "Sudah lewat 24 jam sejak pesan terakhir calon jamaah. Balas lewat tombol \"Buka di WhatsApp\".",
} as const

export async function sendMessage(input: SendInput, deps: SendDeps): Promise<SendResult> {
  const now = (deps.now ?? (() => new Date()))()
  const newId = deps.newId ?? (() => crypto.randomUUID())
  const { store } = deps

  const lead = await store.getLead(input.leadId)
  if (!lead) return { ok: false, status: 404, code: "not_found", message: "Lead tidak ditemukan" }

  const plan = planSend(lead, input.body, now)
  if (!plan.ok) {
    const status = plan.code === "outside_window" ? 422 : 400
    return { ok: false, status, code: plan.code, message: MESSAGES[plan.code] }
  }

  // Template yang sudah tidak ada (mis. dihapus) tidak menggagalkan kiriman: disimpan tanpa template.
  const template = input.templateId ? await store.getTemplate(input.templateId) : null

  // Aturan 4: lead simulasi → tidak memanggil WabaClient sama sekali.
  let waMessageId: string
  if (plan.callWaba) {
    const phoneNumberId = await store.getPhoneNumberId(lead.wa_account_id)
    if (!phoneNumberId) {
      return { ok: false, status: 422, code: "no_wa_account", message: "Akun ini belum punya nomor WhatsApp" }
    }
    try {
      waMessageId = (await deps.getWaba().sendText({ phoneNumberId, to: lead.no_telp, body: plan.body })).waMessageId
    } catch (error) {
      console.error("[send] WabaClient gagal", error)
      return { ok: false, status: 502, code: "send_failed", message: "Pesan gagal dikirim ke WhatsApp. Coba lagi." }
    }
  } else {
    waMessageId = `wamid.SIM_OUT_${newId()}`
  }

  const nowIso = now.toISOString()
  const saved = await store.insertMessage({
    lead_id: lead.id,
    direction: "out",
    body: plan.body,
    wa_message_id: waMessageId,
    status: "sent",
    is_simulated: lead.is_simulated,
    template_id: template?.id ?? null,
    created_at: nowIso,
  })

  // --- Setelah pesan tersimpan: kegagalan dicatat, kiriman tetap dianggap berhasil. ---
  const warnings: string[] = []
  const attempt = async <T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn()
    } catch (error) {
      console.error(`[send] ${label} gagal`, error)
      warnings.push(label)
      return fallback
    }
  }

  const stageApplied = plan.stageChange ? await attempt("stage", () => store.advanceStageToDihubungi(lead.id), false) : false
  await attempt("last_message_at", () => store.touchLead(lead.id, nowIso), undefined)
  if (template) await attempt("usage_count", () => store.setTemplateUsage(template.id, template.usage_count + 1), undefined)
  await attempt(
    "activities",
    () =>
      store.insertActivities(
        lead.id,
        buildSendActivities({ messageId: saved.id, templateId: template?.id ?? null, isSimulated: lead.is_simulated, stageApplied }),
      ),
    undefined,
  )

  return {
    ok: true,
    messageId: saved.id,
    waMessageId,
    stageChanged: stageApplied,
    templateId: template?.id ?? null,
    warnings,
    isSimulated: lead.is_simulated,
    recipient: lead.no_telp,
    waAccountId: lead.wa_account_id,
  }
}

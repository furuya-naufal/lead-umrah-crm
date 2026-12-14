// processInbound() — satu-satunya jalur pesan masuk (desain 3a).
// Dipakai oleh simulator (Sesi 4) DAN webhook Meta asli (Should), jadi yang dites = yang jalan.
//
// Fungsi ini tidak memanggil supabase-js langsung, tetapi lewat "pintu" InboundStore.
// Aplikasi memakai createSupabaseInboundStore() (service role); unit test memakai store palsu di memori.
//
// Pengaman duplikat = constraint UNIQUE di database (bukan pengecekan di kode):
//   - messages.wa_message_id UNIQUE      → insert gagal 23505 = pesan sudah diproses → berhenti dengan tenang.
//   - leads (user_id, no_telp) UNIQUE    → insert gagal 23505 = lead sudah dibuat proses lain → ambil lead itu.
// Pengecekan awal (messageExists) hanya penghemat kerja, bukan pengaman utama.
//
// KETERBATASAN (disetujui user, 6 Des): tanpa transaksi. Dua pesan di detik yang sama bisa membuat
// unread_count kurang 1, dan proses yang terhenti di tengah tidak di-rollback.

import type { CategoryRule } from "@/lib/core/classifyLead"
import type { PackageOption } from "@/lib/core/extractFields"
import type { FieldSources } from "@/lib/core/mergeFields"
import { parseInboundPayload, type InboundMessage } from "@/lib/waba/payload"
import { planInbound, type LeadPatch, type PlannableLead, type PlannedActivity } from "./planInbound"

/** Kode error Postgres untuk pelanggaran constraint UNIQUE. */
export const UNIQUE_VIOLATION = "23505"

export type DbError = { code?: string; message: string }
export type DbResult<T> = { data: T | null; error: DbError | null }

export type StoredLead = PlannableLead & {
  id: string
  user_id: string
  unread_count: number
  last_message_at: string | null
  last_inbound_at: string | null
}

export type NewLeadRow = {
  user_id: string
  wa_account_id: string
  no_telp: string
  nama: string | null
  field_sources: FieldSources
  tanggal_masuk: string
  is_simulated: boolean
}

export type NewMessageRow = {
  lead_id: string
  user_id: string
  direction: "in"
  body: string | null
  wa_message_id: string
  status: "received"
  is_simulated: boolean
  raw: unknown
  created_at: string
}

export type NewActivityRow =
  | { lead_id: string; user_id: string; type: "lead_created" | "message_in"; payload: Record<string, unknown> }
  | (PlannedActivity & { lead_id: string; user_id: string })

export type LeadUpdate = LeadPatch & {
  last_message_at: string
  last_inbound_at: string
  unread_count: number
}

/** Semua akses database yang dibutuhkan processInbound(). Error selain 23505 → method melempar (throw). */
export interface InboundStore {
  findAccount(phoneNumberId: string): Promise<{ id: string; user_id: string } | null>
  messageExists(waMessageId: string): Promise<boolean>
  findLead(userId: string, noTelp: string): Promise<StoredLead | null>
  /** Mengembalikan error apa adanya (termasuk 23505) supaya processInbound yang memutuskan. */
  insertLead(row: NewLeadRow): Promise<DbResult<StoredLead>>
  /** Mengembalikan error apa adanya (termasuk 23505) supaya processInbound yang memutuskan. */
  insertMessage(row: NewMessageRow): Promise<DbResult<{ id: string }>>
  loadContext(userId: string): Promise<{ packages: PackageOption[]; rules: CategoryRule[] }>
  updateLead(leadId: string, userId: string, update: LeadUpdate): Promise<void>
  insertActivities(rows: NewActivityRow[]): Promise<void>
}

export type MessageOutcome =
  | { waMessageId: string; status: "processed"; leadId: string; isNewLead: boolean; messageId: string }
  | { waMessageId: string; status: "duplicate" }
  | { waMessageId: string; status: "unknown_account" }

export type ProcessResult = { ok: true; results: MessageOutcome[] } | { ok: false; error: string }

export class InboundError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message)
    this.name = "InboundError"
  }
}

const isUniqueViolation = (error: DbError | null) => error?.code === UNIQUE_VIOLATION
const later = (a: string | null, b: string) => (a !== null && a > b ? a : b)

export async function processInbound(
  payload: unknown,
  options: { isSimulated: boolean },
  store: InboundStore,
): Promise<ProcessResult> {
  const parsed = parseInboundPayload(payload)
  if (!parsed.ok) return { ok: false, error: parsed.error }

  // statuses[] (centang terkirim/dibaca) diproses terpisah oleh lib/messages/processStatuses.ts (Sesi 10b);
  // webhook mode live (Should) cukup memanggil processStatuses(parsed.statuses, …).
  const results: MessageOutcome[] = []
  for (const message of parsed.messages) {
    results.push(await processOne(message, options.isSimulated, store))
  }
  return { ok: true, results }
}

async function processOne(msg: InboundMessage, isSimulated: boolean, store: InboundStore): Promise<MessageOutcome> {
  const { waMessageId } = msg

  // 1. Routing agen lewat phone_number_id. Tidak dikenal = abaikan.
  const account = await store.findAccount(msg.phoneNumberId)
  if (!account) return { waMessageId, status: "unknown_account" }
  const userId = account.user_id

  // 2. Pengecekan awal duplikat (penghemat kerja saja).
  if (await store.messageExists(waMessageId)) return { waMessageId, status: "duplicate" }

  // 3. Cari / buat lead. 23505 = proses lain baru saja membuat lead yang sama → pakai lead itu.
  let lead = await store.findLead(userId, msg.from)
  let isNewLead = false
  if (!lead) {
    const inserted = await store.insertLead({
      user_id: userId,
      wa_account_id: account.id,
      no_telp: msg.from,
      nama: msg.profileName,
      field_sources: msg.profileName ? { nama: "auto" } : {},
      tanggal_masuk: msg.sentAt,
      is_simulated: isSimulated,
    })
    if (inserted.error) {
      if (!isUniqueViolation(inserted.error)) throw new InboundError("Gagal membuat lead", inserted.error)
      lead = await store.findLead(userId, msg.from)
      if (!lead) throw new InboundError("Lead bentrok (23505) tetapi tidak ditemukan", inserted.error)
    } else if (inserted.data) {
      lead = inserted.data
      isNewLead = true
    } else {
      throw new InboundError("Insert lead tidak mengembalikan data")
    }
  }

  // 4. Simpan pesan. 23505 di wa_message_id = sudah diproses → berhenti dengan tenang (tanpa update lead).
  const saved = await store.insertMessage({
    lead_id: lead.id,
    user_id: userId,
    direction: "in",
    body: msg.body,
    wa_message_id: waMessageId,
    status: "received",
    is_simulated: isSimulated,
    raw: msg.raw,
    created_at: msg.sentAt,
  })
  if (saved.error) {
    if (isUniqueViolation(saved.error)) return { waMessageId, status: "duplicate" }
    throw new InboundError("Gagal menyimpan pesan", saved.error)
  }
  if (!saved.data) throw new InboundError("Insert pesan tidak mengembalikan data")

  // 5. Rule engine (fungsi murni).
  const { packages, rules } = await store.loadContext(userId)
  const plan = planInbound(lead, { kind: msg.kind, body: msg.body, profileName: msg.profileName }, packages, rules)

  // 6. Update lead + log activities.
  await store.updateLead(lead.id, userId, {
    ...plan.patch,
    last_message_at: later(lead.last_message_at, msg.sentAt),
    last_inbound_at: later(lead.last_inbound_at, msg.sentAt),
    unread_count: lead.unread_count + 1,
  })

  const base = { lead_id: lead.id, user_id: userId }
  const activities: NewActivityRow[] = []
  if (isNewLead) activities.push({ ...base, type: "lead_created", payload: { via: "whatsapp", is_simulated: isSimulated } })
  activities.push({ ...base, type: "message_in", payload: { message_id: saved.data.id, wa_message_id: waMessageId, kind: msg.kind } })
  for (const a of plan.activities) activities.push({ ...base, ...a })
  await store.insertActivities(activities)

  return { waMessageId, status: "processed", leadId: lead.id, isNewLead, messageId: saved.data.id }
}

// Data layar Chat dari tabel Supabase — fungsi murni (tanpa DB), dipakai ChatScreen (Sesi 5a).
// Query-nya (use-chat.ts): 1 lead (+ nama paket + follow-up pending terdekat), semua pesan lead itu,
// dan log activities. Realtime cukup memicu query ulang (sama seperti Inbox).

import { messageKind, type InboxKategori, type InboxTahap, type MessageKind } from "./inbox"

export type ChatKategori = InboxKategori
export type ChatTahap = InboxTahap
export type ChatMessageStatus = "received" | "sent" | "delivered" | "read" | "failed"

export type ChatLeadRow = {
  id: string
  nama: string | null
  no_telp: string
  tanggal_masuk: string
  package_id: string | null
  jumlah_pax: number | null
  daerah: string | null
  sumber: string | null
  kategori: ChatKategori
  kategori_override: boolean
  kategori_reason: string | null
  kategori_saran: ChatKategori | null
  kategori_saran_alasan: string | null
  kategori_saran_dismissed: boolean
  prioritas: string[]
  request_khusus: string | null
  keterangan: string | null
  tahap: ChatTahap
  field_sources: unknown
  last_inbound_at: string | null
  unread_count: number
  is_simulated: boolean
  /** Embedded select `packages(nama)` (null jika Jenis Paket kosong). */
  packages: { nama: string } | null
  /** Embedded select follow_ups pending, urut due_at naik, maksimal 1. */
  follow_ups: { id: string; due_at: string; kind: "auto" | "manual"; sequence_day: number | null; note: string | null }[]
}

export type ChatMessageRow = {
  id: string
  direction: "in" | "out"
  body: string | null
  status: ChatMessageStatus
  raw: unknown
  created_at: string
}

export type ActivityRow = {
  id: string
  type:
    | "lead_created"
    | "message_in"
    | "message_out"
    | "category_changed"
    | "stage_changed"
    | "field_updated"
    | "followup_done"
  payload: unknown
  created_at: string
}

export type ChatLead = {
  id: string
  nama: string | null
  noTelp: string
  tanggalMasuk: string
  packageId: string | null
  paket: string | null
  jumlahPax: number | null
  daerah: string | null
  sumber: string | null
  kategori: ChatKategori
  kategoriOverride: boolean
  kategoriReason: string | null
  /** Sistem menyarankan HOT dan agen belum memutuskan (aturan 2: bukan HOT otomatis). */
  saranHot: boolean
  saranHotAlasan: string | null
  prioritas: string[]
  requestKhusus: string | null
  keterangan: string | null
  tahap: ChatTahap
  /** Kolom (nama kolom DB) yang terakhir diisi sistem, bukan agen. */
  autoFields: string[]
  lastInboundAt: string | null
  unreadCount: number
  isSimulated: boolean
  nextFollowUp: { id: string; dueAt: string; label: string } | null
}

export type ChatMessage = {
  id: string
  direction: "in" | "out"
  kind: MessageKind
  /** Isi teks (text) atau caption (gambar). "" jika tidak ada. */
  text: string
  status: ChatMessageStatus
  createdAt: string
}

export type ActivityIcon = "lead" | "in" | "out" | "kategori" | "tahap" | "data" | "followup"

export type ChatActivity = {
  id: string
  icon: ActivityIcon
  description: string
  createdAt: string
}

/** Kolom yang sumbernya "auto" di field_sources (aturan 3: sisanya dianggap bukan hasil sistem). */
export function autoFieldsOf(fieldSources: unknown): string[] {
  if (!fieldSources || typeof fieldSources !== "object" || Array.isArray(fieldSources)) return []
  return Object.entries(fieldSources as Record<string, unknown>)
    .filter(([, source]) => source === "auto")
    .map(([field]) => field)
}

export function toChatLead(row: ChatLeadRow): ChatLead {
  const fu = row.follow_ups[0] ?? null
  return {
    id: row.id,
    nama: row.nama,
    noTelp: row.no_telp,
    tanggalMasuk: row.tanggal_masuk,
    packageId: row.package_id,
    paket: row.packages?.nama ?? null,
    jumlahPax: row.jumlah_pax,
    daerah: row.daerah,
    sumber: row.sumber,
    kategori: row.kategori,
    kategoriOverride: row.kategori_override,
    kategoriReason: row.kategori_reason,
    saranHot: row.kategori_saran === "HOT" && row.kategori !== "HOT" && !row.kategori_saran_dismissed,
    saranHotAlasan: row.kategori_saran_alasan,
    prioritas: row.prioritas,
    requestKhusus: row.request_khusus,
    keterangan: row.keterangan,
    tahap: row.tahap,
    autoFields: autoFieldsOf(row.field_sources),
    lastInboundAt: row.last_inbound_at,
    unreadCount: row.unread_count,
    isSimulated: row.is_simulated,
    nextFollowUp: fu
      ? {
          id: fu.id,
          dueAt: fu.due_at,
          label: fu.kind === "auto" && fu.sequence_day ? `Follow-up hari ke-${fu.sequence_day}` : fu.note?.trim() || "Follow-up manual",
        }
      : null,
  }
}

export function toChatMessage(row: ChatMessageRow): ChatMessage {
  return {
    id: row.id,
    direction: row.direction,
    kind: messageKind(row.raw),
    text: row.body?.trim() ?? "",
    status: row.status,
    createdAt: row.created_at,
  }
}

/** Pesan urut lama → baru; seri waktu → urutan asli (stabil). */
export function buildThread(rows: readonly ChatMessageRow[]): ChatMessage[] {
  return rows.map(toChatMessage).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

// ---------------------------------------------------------------------------
// Panel Data Lead (baca saja di 5a; edit di 5e)
// ---------------------------------------------------------------------------

export type LeadDataRow = {
  label: string
  /** Teks yang ditampilkan; null = "Belum diisi". */
  value: string | null
  /** Diisi sistem (badge "otomatis"). */
  auto: boolean
}

/** Format tanggal dipisah supaya fungsi ini tetap murni & mudah dites. */
export function buildLeadDataRows(lead: ChatLead, formatDate: (iso: string) => string): LeadDataRow[] {
  const auto = (field: string) => lead.autoFields.includes(field)
  const text = (v: string | null) => (v?.trim() ? v.trim() : null)
  return [
    { label: "Nama", value: text(lead.nama), auto: auto("nama") },
    { label: "No Telp", value: lead.noTelp, auto: false },
    { label: "Tanggal Masuk", value: formatDate(lead.tanggalMasuk), auto: false },
    { label: "Jenis Paket", value: text(lead.paket), auto: auto("package_id") },
    { label: "Jumlah Pax", value: lead.jumlahPax ? `${lead.jumlahPax} orang` : null, auto: auto("jumlah_pax") },
    { label: "Daerah", value: text(lead.daerah), auto: auto("daerah") },
    { label: "Klasifikasi Sumber", value: text(lead.sumber), auto: auto("sumber") },
    { label: "Prioritas", value: lead.prioritas.length ? lead.prioritas.join(", ") : null, auto: auto("prioritas") },
    { label: "Request khusus", value: text(lead.requestKhusus), auto: auto("request_khusus") },
    { label: "Keterangan", value: text(lead.keterangan), auto: auto("keterangan") },
  ].map((r) => ({ ...r, auto: r.auto && r.value !== null }))
}

// ---------------------------------------------------------------------------
// Log aktivitas → kalimat untuk agen
// ---------------------------------------------------------------------------

const FIELD_LABEL: Record<string, string> = {
  nama: "Nama",
  package_id: "Jenis Paket",
  jumlah_pax: "Jumlah Pax",
  daerah: "Daerah",
  sumber: "Klasifikasi Sumber",
  prioritas: "Prioritas",
  request_khusus: "Request khusus",
  keterangan: "Keterangan",
}

const KIND_LABEL: Record<string, string> = {
  audio: "pesan suara",
  image: "gambar",
  other: "pesan",
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null
}

function valueText(v: unknown): string | null {
  if (Array.isArray(v)) return v.length ? v.join(", ") : null
  if (typeof v === "number") return String(v)
  return str(v)
}

/**
 * Payload lama (seed) memakai `dari`/`ke`/`oleh`, payload dari kode memakai `from`/`to`/`by`.
 * Keduanya dibaca.
 */
export function describeActivity(row: ActivityRow): ChatActivity {
  const p = (row.payload && typeof row.payload === "object" ? row.payload : {}) as Record<string, unknown>
  const from = p.from ?? p.dari
  const to = p.to ?? p.ke
  const by = str(p.by) ?? str(p.oleh)
  const base = { id: row.id, createdAt: row.created_at }

  switch (row.type) {
    case "lead_created": {
      const via = str(p.via)
      const how = via === "whatsapp" ? " dari WhatsApp" : via === "manual" ? " (input manual)" : ""
      return { ...base, icon: "lead", description: `Lead masuk${how}` }
    }
    case "message_in": {
      const kind = str(p.kind)
      const what = kind && KIND_LABEL[kind] ? ` (${KIND_LABEL[kind]})` : ""
      return { ...base, icon: "in", description: `Pesan masuk${what}` }
    }
    case "message_out":
      return { ...base, icon: "out", description: p.template_id ? "Balasan terkirim (dari Saran Balasan)" : "Balasan terkirim" }
    case "category_changed": {
      const reason = str(p.reason) ?? str(p.alasan)
      const action = str(p.action)
      if (action === "saran_dismissed") {
        return { ...base, icon: "kategori", description: `Saran HOT diabaikan agen${reason ? ` · ${reason}` : ""}` }
      }
      const who = by === "system" ? "otomatis" : action === "saran_accepted" ? "saran HOT diterima agen" : "oleh agen"
      const arrow = str(from) && str(to) ? `${str(from)} → ${str(to)}` : str(to) ?? "diubah"
      return { ...base, icon: "kategori", description: `Kategori ${arrow} (${who})${reason ? ` · ${reason}` : ""}` }
    }
    case "stage_changed": {
      const arrow = str(from) && str(to) ? `${str(from)} → ${str(to)}` : str(to) ?? "diubah"
      const auto = by === "system" ? " (otomatis)" : ""
      return { ...base, icon: "tahap", description: `Tahap ${arrow}${auto}` }
    }
    case "field_updated": {
      const field = str(p.field)
      const label = (field && FIELD_LABEL[field]) ?? field ?? "Data"
      // package_id berisi uuid → yang ditampilkan nama paket (to_label, dari edit agen 5e) bila ada.
      const value = field === "package_id" ? str(p.to_label) : valueText(to)
      const auto = str(p.source) === "auto"
      const cleared = !auto && field !== null && (to == null || (Array.isArray(to) && to.length === 0))
      const how = auto ? "terisi otomatis" : cleared ? "dikosongkan agen" : "diubah agen"
      return { ...base, icon: "data", description: `${label} ${how}${value ? `: ${value}` : ""}` }
    }
    case "followup_done": {
      // Sesi 6: payload.action = done | skipped | created. Seed lama tanpa action = selesai.
      const action = str(p.action)
      if (action === "skipped") return { ...base, icon: "followup", description: "Follow-up dilewati" }
      if (action === "created") {
        const note = str(p.note)
        return { ...base, icon: "followup", description: `Follow-up dijadwalkan${note ? `: ${note}` : ""}` }
      }
      return { ...base, icon: "followup", description: "Follow-up selesai" }
    }
    default:
      return { ...base, icon: "data", description: "Aktivitas" }
  }
}

/** Log terbaru di atas. */
export function buildActivities(rows: readonly ActivityRow[]): ChatActivity[] {
  return rows.map(describeActivity).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** id di URL /chat/[id] harus uuid; selain itu langsung "tidak ditemukan" (tanpa query). */
export function isUuid(value: string): boolean {
  return UUID_RE.test(value)
}

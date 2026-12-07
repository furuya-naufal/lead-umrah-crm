// Data baris Inbox dari tabel Supabase — fungsi murni (tanpa DB), dipakai InboxScreen (Sesi 4c).
// Query-nya: leads + 1 pesan terakhir per lead (embedded select). Realtime cukup memicu query ulang.

export type InboxKategori = "COLD" | "WARM" | "HOT"
export type InboxTahap = "Baru" | "Dihubungi" | "Negosiasi" | "DP" | "Closing" | "Batal"
export type MessageKind = "text" | "audio" | "image" | "location" | "sticker" | "other"

export type InboxMessageRow = {
  direction: "in" | "out"
  body: string | null
  raw: unknown
  created_at: string
}

export type InboxLeadRow = {
  id: string
  nama: string | null
  no_telp: string
  kategori: InboxKategori
  kategori_saran: InboxKategori | null
  kategori_saran_dismissed: boolean
  tahap: InboxTahap
  unread_count: number
  last_message_at: string | null
  created_at: string
  /** Hasil embedded select, maksimal 1 (pesan terbaru). */
  messages: InboxMessageRow[]
}

export type InboxItem = {
  id: string
  nama: string | null
  noTelp: string
  kategori: InboxKategori
  /** Sistem menyarankan HOT (agen belum memutuskan). Aturan 2: bukan HOT otomatis. */
  saranHot: boolean
  tahap: InboxTahap
  unreadCount: number
  /** Cuplikan pesan terakhir ("" jika belum ada pesan). */
  lastMessage: string
  lastMessageAt: string
  lastMessageDirection: "in" | "out" | null
}

export type InboxFilter = "Semua" | InboxKategori | "Belum dibalas"
export const INBOX_FILTERS: InboxFilter[] = ["Semua", "HOT", "WARM", "COLD", "Belum dibalas"]

/** Jenis pesan dibaca dari messages.raw (potongan payload Meta). Tanpa raw = teks (mis. pesan keluar). */
export function messageKind(raw: unknown): MessageKind {
  const type = (raw as { messages?: { type?: unknown }[] } | null)?.messages?.[0]?.type
  if (type === undefined) return "text"
  if (type === "text" || type === "audio" || type === "image" || type === "location" || type === "sticker") return type
  return "other"
}

/** Cuplikan pesan untuk Inbox. VN & gambar = label (keputusan 2 Des). */
export function messagePreview(msg: Pick<InboxMessageRow, "body" | "raw">): string {
  const body = msg.body?.trim() ?? ""
  switch (messageKind(msg.raw)) {
    case "audio":
      return "🎤 Pesan suara"
    case "image":
      return body ? `[Gambar] ${body}` : "[Gambar]"
    case "location":
      return "[Lokasi]"
    case "sticker":
      return "[Stiker]"
    case "other":
      return "[Pesan]"
    default:
      return body
  }
}

/** Aturan Saran HOT satu-satunya (Inbox, Chat, Pipeline): saran HOT, belum HOT, belum diabaikan agen. */
export function isSaranHot(row: Pick<InboxLeadRow, "kategori" | "kategori_saran" | "kategori_saran_dismissed">): boolean {
  return row.kategori_saran === "HOT" && row.kategori !== "HOT" && !row.kategori_saran_dismissed
}

export function toInboxItem(row: InboxLeadRow): InboxItem {
  const last = row.messages[0] ?? null
  return {
    id: row.id,
    nama: row.nama,
    noTelp: row.no_telp,
    kategori: row.kategori,
    saranHot: isSaranHot(row),
    tahap: row.tahap,
    unreadCount: row.unread_count,
    lastMessage: last ? messagePreview(last) : "",
    lastMessageAt: row.last_message_at ?? last?.created_at ?? row.created_at,
    lastMessageDirection: last?.direction ?? null,
  }
}

/** Ubah hasil query jadi daftar Inbox, terbaru di atas. */
export function buildInboxItems(rows: readonly InboxLeadRow[]): InboxItem[] {
  return rows.map(toInboxItem).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
}

export function matchesFilter(item: InboxItem, filter: InboxFilter): boolean {
  if (filter === "Semua") return true
  if (filter === "Belum dibalas") return item.lastMessageDirection === "in"
  return item.kategori === filter
}

export function countByFilter(items: readonly InboxItem[]): Record<InboxFilter, number> {
  return Object.fromEntries(
    INBOX_FILTERS.map((f) => [f, items.filter((i) => matchesFilter(i, f)).length]),
  ) as Record<InboxFilter, number>
}

/** Ringkasan "X lead bisa masuk HOT" (Sesi 5d): lead dengan saran HOT yang belum diputuskan agen. */
export function countSaranHot(items: readonly InboxItem[]): number {
  return items.filter((i) => i.saranHot).length
}

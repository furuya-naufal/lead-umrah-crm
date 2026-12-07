// Papan Pipeline dari tabel Supabase — fungsi murni (tanpa DB), dipakai PipelineScreen (Sesi 7).
// Query-nya: leads + packages(nama). Geser kartu = PATCH /api/leads/:id/stage (route Sesi 5d).

import { isSaranHot, type InboxKategori } from "@/lib/inbox"
import { TAHAP_VALUES, type Tahap } from "@/lib/leads/planLeadChange"

export type PipelineLeadRow = {
  id: string
  nama: string | null
  no_telp: string
  kategori: InboxKategori
  kategori_saran: InboxKategori | null
  kategori_saran_dismissed: boolean
  tahap: Tahap
  jumlah_pax: number | null
  last_message_at: string | null
  created_at: string
  /** Hasil embedded select (many-to-one) → objek, atau null jika belum ada paket. */
  packages: { nama: string } | null
}

export type PipelineCard = {
  id: string
  nama: string | null
  noTelp: string
  kategori: InboxKategori
  saranHot: boolean
  tahap: Tahap
  paket: string | null
  jumlahPax: number | null
  /** Dasar urutan kartu: pesan terakhir, kalau belum ada pakai waktu lead dibuat. */
  sortAt: string
}

export type Board = {
  columns: Record<Tahap, PipelineCard[]>
  counts: Record<Tahap, number>
  total: number
}

export function toPipelineCard(row: PipelineLeadRow): PipelineCard {
  return {
    id: row.id,
    nama: row.nama,
    noTelp: row.no_telp,
    kategori: row.kategori,
    saranHot: isSaranHot(row),
    tahap: row.tahap,
    paket: row.packages?.nama ?? null,
    jumlahPax: row.jumlah_pax,
    sortAt: row.last_message_at ?? row.created_at,
  }
}

/** Kelompokkan lead ke 6 kolom. Dalam kolom: terbaru di atas; seri → id (urutan stabil). */
export function buildBoard(rows: readonly PipelineLeadRow[]): Board {
  const columns = Object.fromEntries(TAHAP_VALUES.map((t) => [t, [] as PipelineCard[]])) as Record<Tahap, PipelineCard[]>
  const cards = rows
    .map(toPipelineCard)
    .sort((a, b) => b.sortAt.localeCompare(a.sortAt) || a.id.localeCompare(b.id))
  for (const card of cards) columns[card.tahap]?.push(card)
  const counts = Object.fromEntries(TAHAP_VALUES.map((t) => [t, columns[t].length])) as Record<Tahap, number>
  return { columns, counts, total: cards.length }
}

export type DropPlan = { kind: "move"; to: Tahap } | { kind: "noop" } | { kind: "invalid" }

/** Hasil melepas kartu: `over` = id area jatuh (nama kolom) atau null jika di luar kolom. */
export function planDrop(current: Tahap, over: unknown): DropPlan {
  if (over === null || over === undefined) return { kind: "noop" }
  if (typeof over !== "string" || !(TAHAP_VALUES as readonly string[]).includes(over)) return { kind: "invalid" }
  if (over === current) return { kind: "noop" }
  return { kind: "move", to: over as Tahap }
}

// Data layar Hari Ini dari tabel Supabase — fungsi murni (tanpa DB), Sesi 6c.
// Query-nya (use-today.ts): follow_ups status pending + due_at < awal lusa WIB, digabung data lead
// (embedded select). Pengelompokan Terlambat / Hari Ini / Besok memakai `groupFollowUps` (6a).

import { groupFollowUps, type Grouped } from "./jakarta"
import type { FollowUpKind } from "./planFollowUp"

export type TodayKategori = "COLD" | "WARM" | "HOT"
export type TodayTahap = "Baru" | "Dihubungi" | "Negosiasi" | "DP" | "Closing" | "Batal"

export type TodayRow = {
  id: string
  lead_id: string
  due_at: string
  kind: FollowUpKind
  sequence_day: number | null
  note: string | null
  status: string
  /** Embedded select; null hanya jika lead tidak terbaca (RLS) → baris dilewati. */
  lead: {
    id: string
    nama: string | null
    no_telp: string
    kategori: TodayKategori
    tahap: TodayTahap
    packages: { nama: string } | null
  } | null
}

export type TodayItem = {
  id: string
  leadId: string
  dueAt: string
  /** Dipakai groupFollowUps (hanya `pending` yang tampil). */
  due_at: string
  status: string
  kind: FollowUpKind
  /** "Hari ke-3" / "Manual" */
  label: string
  /** Catatan agen, atau teks bawaan. */
  note: string
  nama: string | null
  noTelp: string
  kategori: TodayKategori
  tahap: TodayTahap
  paket: string | null
}

export const DEFAULT_NOTE = "Tanyakan kabar dan lanjutkan obrolan."

export function followUpLabel(kind: FollowUpKind, sequenceDay: number | null): string {
  if (kind === "auto" && sequenceDay) return `Hari ke-${sequenceDay}`
  return kind === "manual" ? "Manual" : "Otomatis"
}

export function toTodayItem(row: TodayRow): TodayItem | null {
  if (!row.lead) return null
  return {
    id: row.id,
    leadId: row.lead_id,
    dueAt: row.due_at,
    due_at: row.due_at,
    status: row.status,
    kind: row.kind,
    label: followUpLabel(row.kind, row.sequence_day),
    note: row.note?.trim() || DEFAULT_NOTE,
    nama: row.lead.nama,
    noTelp: row.lead.no_telp,
    kategori: row.lead.kategori,
    tahap: row.lead.tahap,
    paket: row.lead.packages?.nama ?? null,
  }
}

export function buildToday(rows: readonly TodayRow[], now: Date): Grouped<TodayItem> {
  const items = rows.map(toTodayItem).filter((x): x is TodayItem => x !== null)
  return groupFollowUps(items, now)
}

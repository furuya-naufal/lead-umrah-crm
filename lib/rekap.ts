// Rekap (tabel ala sheet recap, 11 kolom) dari tabel Supabase — fungsi murni (tanpa DB), Sesi 8.
// Query: leads + packages(nama). Kolom "No" TIDAK disimpan: dihitung saat tampil (desain bagian 2).
// Rekap hanya baca; edit lewat panel Data Lead di Chat.

import { autoFieldsOf } from "@/lib/chat"
import { formatDate, formatPhone } from "@/lib/format"
import { jakartaToIso } from "@/lib/followups/jakarta"
import { matchesNameOrPhone } from "@/lib/followups/leadPicker"
import type { InboxKategori, InboxTahap } from "@/lib/inbox"

export type RekapSumber = "Referral" | "Meta Ads" | "Repeat Order"

export type RekapLeadRow = {
  id: string
  nama: string | null
  no_telp: string
  tanggal_masuk: string
  package_id: string | null
  jumlah_pax: number | null
  daerah: string | null
  sumber: RekapSumber | null
  kategori: InboxKategori
  prioritas: string[] | null
  keterangan: string | null
  tahap: InboxTahap
  field_sources: unknown
  /** Hasil embedded select (many-to-one) → objek, atau null. */
  packages: { nama: string } | null
}

/** Kolom tabel Rekap (urut sama dengan sheet; "No" tidak termasuk, dihitung saat tampil). */
export type RekapColumn = "nama" | "noTelp" | "tanggalMasuk" | "jenisPaket" | "jumlahPax" | "daerah" | "sumber" | "kategori" | "prioritas" | "keterangan"

export type RekapRow = {
  id: string
  nama: string | null
  noTelp: string
  /** "+62 812-3456-789" */
  noTelpLabel: string
  tanggalMasuk: string
  /** "7 Des 2026" (WIB) */
  tanggalMasukLabel: string
  packageId: string | null
  jenisPaket: string | null
  jumlahPax: number | null
  daerah: string | null
  sumber: RekapSumber | null
  kategori: InboxKategori
  /** "Jadwal, Harga" atau null jika kosong. */
  prioritas: string | null
  keterangan: string | null
  tahap: InboxTahap
  /** Kolom yang terakhir diisi sistem (badge "otomatis"); hanya kolom yang ada isinya. */
  auto: Partial<Record<RekapColumn, true>>
}

const text = (v: string | null | undefined): string | null => (v?.trim() ? v.trim() : null)

export function toRekapRow(row: RekapLeadRow): RekapRow {
  const src = autoFieldsOf(row.field_sources)
  const prioritas = row.prioritas?.length ? row.prioritas.join(", ") : null
  const out: RekapRow = {
    id: row.id,
    nama: text(row.nama),
    noTelp: row.no_telp,
    noTelpLabel: formatPhone(row.no_telp),
    tanggalMasuk: row.tanggal_masuk,
    tanggalMasukLabel: formatDate(row.tanggal_masuk),
    packageId: row.package_id,
    jenisPaket: row.packages?.nama ?? null,
    jumlahPax: row.jumlah_pax,
    daerah: text(row.daerah),
    sumber: row.sumber,
    kategori: row.kategori,
    prioritas,
    keterangan: text(row.keterangan),
    tahap: row.tahap,
    auto: {},
  }
  const mark = (field: string, col: RekapColumn, filled: boolean) => {
    if (src.includes(field) && filled) out.auto[col] = true
  }
  mark("nama", "nama", out.nama !== null)
  mark("package_id", "jenisPaket", out.jenisPaket !== null)
  mark("jumlah_pax", "jumlahPax", out.jumlahPax !== null)
  mark("daerah", "daerah", out.daerah !== null)
  mark("sumber", "sumber", out.sumber !== null)
  mark("prioritas", "prioritas", prioritas !== null)
  mark("keterangan", "keterangan", out.keterangan !== null)
  return out
}

/** Terbaru di atas (tanggal masuk); seri → id supaya urutan stabil. Tidak mengubah masukan. */
export function buildRekap(rows: readonly RekapLeadRow[]): RekapRow[] {
  return rows
    .map(toRekapRow)
    .sort((a, b) => Date.parse(b.tanggalMasuk) - Date.parse(a.tanggalMasuk) || a.id.localeCompare(b.id))
}

// ---------------------------------------------------------------------------
// Filter
// ---------------------------------------------------------------------------

/** Nilai khusus filter Jenis Paket: lead yang belum punya paket. */
export const NO_PACKAGE = "__none__"
const DAY_MS = 24 * 60 * 60 * 1000

export type RekapFilter = {
  kategori: InboxKategori | null
  tahap: InboxTahap | null
  /** package_id, atau NO_PACKAGE. */
  paket: string | null
  sumber: RekapSumber | null
  /** "YYYY-MM-DD" (hari WIB), "" = tanpa batas. */
  dari: string
  sampai: string
  /** Nama atau nomor. */
  q: string
}

export const EMPTY_FILTER: RekapFilter = { kategori: null, tahap: null, paket: null, sumber: null, dari: "", sampai: "", q: "" }

/** Tanggal "YYYY-MM-DD" valid → awal hari WIB (ms); selain itu null (dianggap tanpa batas). */
function dayStartMs(date: string): number | null {
  const iso = jakartaToIso(date, "00:00")
  return iso ? Date.parse(iso) : null
}

/** Dari > Sampai → rentang tidak masuk akal (UI menampilkan pesan; hasil filter kosong). */
export function isRangeInvalid(f: Pick<RekapFilter, "dari" | "sampai">): boolean {
  const from = dayStartMs(f.dari)
  const to = dayStartMs(f.sampai)
  return from !== null && to !== null && from > to
}

export function matchesRekapFilter(row: RekapRow, f: RekapFilter): boolean {
  if (f.kategori && row.kategori !== f.kategori) return false
  if (f.tahap && row.tahap !== f.tahap) return false
  if (f.sumber && row.sumber !== f.sumber) return false
  if (f.paket === NO_PACKAGE ? row.packageId !== null : f.paket && row.packageId !== f.paket) return false
  const at = Date.parse(row.tanggalMasuk)
  const from = dayStartMs(f.dari)
  const to = dayStartMs(f.sampai)
  if (from !== null && at < from) return false
  if (to !== null && at >= to + DAY_MS) return false // "Sampai" inklusif sepanjang hari itu
  if (from !== null && to !== null && from > to) return false
  return matchesNameOrPhone({ nama: row.nama, noTelp: row.noTelp }, f.q)
}

export function filterRekap(rows: readonly RekapRow[], f: RekapFilter): RekapRow[] {
  return rows.filter((r) => matchesRekapFilter(r, f))
}

/** Jumlah filter yang aktif (untuk tombol "Hapus filter"). Dari+Sampai dihitung satu. */
export function activeFilterCount(f: RekapFilter): number {
  return [f.kategori, f.tahap, f.paket, f.sumber, f.dari || f.sampai, f.q.trim()].filter(Boolean).length
}

// ---------------------------------------------------------------------------
// Opsi filter Jenis Paket
// ---------------------------------------------------------------------------

export type PackageRow = { id: string; nama: string; urutan: number; aktif: boolean }
export type PackageOption = { id: string; nama: string }

/** Semua paket agen (termasuk nonaktif: lead lama masih bisa memakainya), urut `urutan` lalu nama. */
export function buildPackageOptions(rows: readonly PackageRow[]): PackageOption[] {
  return [...rows]
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama, "id"))
    .map((p) => ({ id: p.id, nama: p.nama }))
}

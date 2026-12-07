// Export Rekap ke CSV — fungsi murni (Sesi 8e, Opsi A: dibuat di browser dari baris hasil filter).
// 11 kolom sama dengan tabel; "No" dihitung ulang dari 1. Tanpa akses DB.

import { jakartaDateString } from "@/lib/followups/jakarta"
import type { RekapRow } from "@/lib/rekap"

export const CSV_HEADERS = [
  "No",
  "Nama",
  "No Telp",
  "Tanggal Masuk",
  "Jenis Paket",
  "Jumlah Pax",
  "Daerah",
  "Sumber",
  "Kategori",
  "Prioritas",
  "Keterangan",
] as const

const BOM = "﻿" // supaya Excel membaca UTF-8 (huruf Indonesia) dengan benar
const EOL = "\r\n"

/**
 * Pengaman CSV injection: Nama/Keterangan berasal dari chat orang lain. Sel berawalan = + - @ (atau tab / CR)
 * dibaca Excel/Sheets sebagai rumus → beri awalan ' supaya jadi teks biasa.
 */
export function neutralizeFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

/** Escape CSV (RFC 4180): bungkus dengan " jika memuat koma, kutip, atau baris baru; " → "". */
export function escapeCsv(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Sel teks biasa: kosong → "", lalu pengaman rumus, lalu escape. */
export function textCell(value: string | number | null): string {
  if (value === null) return ""
  return escapeCsv(neutralizeFormula(String(value)))
}

/**
 * Nomor telepon (digit saja, mis. 6281200000001). Excel menampilkan angka 13 digit sebagai 6,2812E+12,
 * jadi dibungkus ="…" supaya terbaca sebagai teks. Bukan rumus berbahaya: isinya hanya digit (disaring).
 */
export function phoneCell(noTelp: string): string {
  const digits = noTelp.replace(/\D/g, "")
  return digits ? `="${digits}"` : ""
}

/** Tanggal masuk sebagai "YYYY-MM-DD" menurut hari WIB (bisa diurutkan, dikenali Excel). */
export function csvDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? "" : jakartaDateString(d)
}

export function buildCsv(rows: readonly RekapRow[]): string {
  const lines = rows.map((r, i) =>
    [
      String(i + 1),
      textCell(r.nama),
      phoneCell(r.noTelp),
      csvDate(r.tanggalMasuk),
      textCell(r.jenisPaket),
      textCell(r.jumlahPax),
      textCell(r.daerah),
      textCell(r.sumber),
      textCell(r.kategori),
      textCell(r.prioritas),
      textCell(r.keterangan),
    ].join(","),
  )
  return BOM + [CSV_HEADERS.join(","), ...lines].join(EOL) + EOL
}

/** rekap-umrah-2026-12-07.csv (tanggal hari ini menurut WIB). */
export function csvFilename(now: Date = new Date()): string {
  return `rekap-umrah-${jakartaDateString(now)}.csv`
}

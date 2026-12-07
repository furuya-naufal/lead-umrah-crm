// Jenis Paket: validasi + rencana tulis (Sesi 9i, endpoint #22) — fungsi murni, tanpa DB.
//
// Paket tidak pernah dihapus (hanya dinonaktifkan). Nama unik per agen (tanpa peduli huruf besar/kecil).
// `keywords` = alias yang dibaca extractFields untuk mengenali paket dari chat ("yg turki" → Plus Turkey).
// Ekstraksi hanya memakai paket AKTIF (supabaseStore.loadContext); lead lama tetap menampilkan paket nonaktifnya.

import { toPhrase } from "@/lib/core/normalize"
import { cleanKeywords } from "@/lib/templates/planTemplate"

export const MIN_NAMA = 2
export const MAX_NAMA = 40
export const MAX_PACKAGE_KEYWORDS = 20
export const MAX_PACKAGE_KEYWORD_LENGTH = 60

export type PackageRow = { id: string; nama: string; urutan: number; aktif: boolean; keywords: string[] }

export type PackageInsert = { nama: string; keywords: string[]; urutan: number; aktif: true }
export type PackagePatch = { nama?: string; keywords?: string[]; aktif?: boolean }
export type PackageOrderUpdate = { id: string; urutan: number }

type Fail = { ok: false; code: "no_change" | "invalid_name" | "invalid_keywords" | "duplicate" | "cannot_move"; message: string }

const squash = (s: string) => s.trim().replace(/\s+/g, " ")

/** Urutan tampil: `urutan` kecil di atas; sama → nama (supaya stabil). */
export function sortPackages<T extends Pick<PackageRow, "urutan" | "nama">>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama, "id"))
}

function checkNama(
  raw: string,
  others: readonly Pick<PackageRow, "nama">[],
): { ok: true; value: string } | Fail {
  const nama = squash(raw)
  if (nama.length < MIN_NAMA) return { ok: false, code: "invalid_name", message: `Nama paket minimal ${MIN_NAMA} huruf.` }
  if (nama.length > MAX_NAMA) return { ok: false, code: "invalid_name", message: `Nama paket maksimal ${MAX_NAMA} huruf.` }
  if (others.some((o) => o.nama.trim().toLowerCase() === nama.toLowerCase())) {
    return { ok: false, code: "duplicate", message: `Paket "${nama}" sudah ada.` }
  }
  return { ok: true, value: nama }
}

function checkKeywords(input: readonly string[]): { ok: true; value: string[] } | Fail {
  const keywords = cleanKeywords(input)
  if (keywords.length > MAX_PACKAGE_KEYWORDS) {
    return { ok: false, code: "invalid_keywords", message: `Alias maksimal ${MAX_PACKAGE_KEYWORDS}.` }
  }
  if (keywords.some((k) => k.length > MAX_PACKAGE_KEYWORD_LENGTH)) {
    return { ok: false, code: "invalid_keywords", message: `Satu alias maksimal ${MAX_PACKAGE_KEYWORD_LENGTH} huruf.` }
  }
  // Alias yang kosong setelah dinormalkan (hanya tanda baca/emoji) tidak akan pernah cocok.
  const empty = keywords.find((k) => toPhrase(k).length === 0)
  if (empty !== undefined) {
    return { ok: false, code: "invalid_keywords", message: `Alias "${empty}" tidak berisi huruf atau angka.` }
  }
  return { ok: true, value: keywords }
}

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i])

export function planPackageCreate(
  input: { nama: string; keywords?: readonly string[] },
  existing: readonly PackageRow[],
): { ok: true; insert: PackageInsert } | Fail {
  const nama = checkNama(input.nama, existing)
  if (!nama.ok) return nama
  const keywords = checkKeywords(input.keywords ?? [])
  if (!keywords.ok) return keywords
  // Paket baru di paling bawah.
  const urutan = existing.reduce((max, p) => Math.max(max, p.urutan), 0) + 1
  return { ok: true, insert: { nama: nama.value, keywords: keywords.value, urutan, aktif: true } }
}

export function planPackageUpdate(
  pkg: PackageRow,
  input: { nama?: string; keywords?: readonly string[]; aktif?: boolean },
  existing: readonly PackageRow[],
): { ok: true; patch: PackagePatch } | Fail {
  const patch: PackagePatch = {}

  if (input.nama !== undefined) {
    const nama = checkNama(
      input.nama,
      existing.filter((p) => p.id !== pkg.id),
    )
    if (!nama.ok) return nama
    if (nama.value !== pkg.nama) patch.nama = nama.value
  }
  if (input.keywords !== undefined) {
    const keywords = checkKeywords(input.keywords)
    if (!keywords.ok) return keywords
    if (!same(keywords.value, pkg.keywords)) patch.keywords = keywords.value
  }
  if (input.aktif !== undefined && input.aktif !== pkg.aktif) patch.aktif = input.aktif

  if (Object.keys(patch).length === 0) return { ok: false, code: "no_change", message: "Tidak ada yang diubah." }
  return { ok: true, patch }
}

/**
 * Tukar paket dengan tetangganya (atas/bawah). Urutan dinomori ulang 1..N supaya nilai `urutan` yang
 * kembar (mis. seed) tidak membuat tukar-posisi tidak berefek. Hanya baris yang nomornya berubah dikembalikan.
 * Penulisan ke DB tidak memakai transaksi (keterbatasan): pemanggil memuat ulang setelahnya.
 */
export function planPackageMove(
  existing: readonly PackageRow[],
  id: string,
  direction: "up" | "down",
): { ok: true; updates: PackageOrderUpdate[] } | Fail {
  const list = sortPackages(existing)
  const i = list.findIndex((p) => p.id === id)
  const j = direction === "up" ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= list.length) {
    return { ok: false, code: "cannot_move", message: direction === "up" ? "Paket ini sudah paling atas." : "Paket ini sudah paling bawah." }
  }
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  const updates = next.flatMap((p, k) => (p.urutan === k + 1 ? [] : [{ id: p.id, urutan: k + 1 }]))
  return { ok: true, updates }
}

/** Apakah menonaktifkan paket ini membuat tidak ada paket aktif lagi? (untuk peringatan di sheet) */
export function wouldLeaveNoActive(existing: readonly Pick<PackageRow, "id" | "aktif">[], id: string): boolean {
  return !existing.some((p) => p.id !== id && p.aktif)
}

// 5b. extractFields(text, packages, hotKeywords) — ekstraksi pola sederhana dari pesan masuk.
// Fungsi murni (tanpa DB). Hasil digabung ke lead lewat mergeFields (3b).
// Nama, Daerah, Sumber, Keterangan TIDAK diekstrak (diisi agen / nama profil WA).

import { containsPhrase, normalize, toPhrase, type NormalizeOptions } from "./normalize"

export type Prioritas = "Jadwal" | "Harga" | "Fasilitas"

export type PackageOption = {
  id: string
  nama: string
  /** Alias paket (kolom packages.keywords). */
  keywords: readonly string[]
}

export type ExtractedFields = {
  jumlah_pax: number | null
  package_id: string | null
  prioritas: Prioritas[]
  /** Keyword request khusus yang muncul (teks keyword apa adanya). */
  request_khusus: string[]
}

// --- Jumlah Pax ------------------------------------------------------------
const PAX_REGEX = /(?:^|\s)(\d{1,2})\s*(?:org|orang|orng|pax|jamaah|jemaah)(?=\s|$)/g
const PAX_WORDS: Record<string, number> = { sendirian: 1, berdua: 2, bertiga: 3, berempat: 4 }

function extractPax(text: string, tokens: readonly string[]): number | null {
  const found = new Set<number>()
  for (const match of text.matchAll(PAX_REGEX)) {
    const n = Number(match[1])
    if (n > 0) found.add(n)
  }
  for (const t of tokens) {
    if (t in PAX_WORDS) found.add(PAX_WORDS[t])
  }
  // Dua angka berbeda (mis. "2 org dewasa dan 1 org anak") = ambigu → agen yang isi.
  return found.size === 1 ? [...found][0] : null
}

// --- Prioritas -------------------------------------------------------------
const BULAN = [
  "januari", "februari", "maret", "april", "mei", "juni",
  "juli", "agustus", "september", "oktober", "november", "desember",
]

// Urutan kunci = urutan output (Jadwal · Harga · Fasilitas).
export const PRIORITAS_KEYWORDS: Record<Prioritas, readonly string[]> = {
  Jadwal: ["jadwal", "kapan", ...BULAN],
  Harga: ["harga", "biaya", "brp", "berapa", "budget", "dp", "cicil"],
  Fasilitas: ["hotel", "kamar", "pesawat", "maskapai", "makan", "fasilitas"],
}

// --- Utama -----------------------------------------------------------------
export function extractFields(
  text: string,
  packages: readonly PackageOption[],
  hotKeywords: readonly string[],
  options: NormalizeOptions = {},
): ExtractedFields {
  const { text: normText, tokens } = normalize(text, options)
  const has = (keyword: string) => containsPhrase(tokens, toPhrase(keyword, options))

  // Jenis Paket: keputusan 6 Des → cocok dengan 2+ paket = dibiarkan kosong.
  const matchedPackages = packages.filter((p) => p.keywords.some(has))
  const package_id = matchedPackages.length === 1 ? matchedPackages[0].id : null

  const prioritas = (Object.keys(PRIORITAS_KEYWORDS) as Prioritas[]).filter((p) =>
    PRIORITAS_KEYWORDS[p].some(has),
  )

  const request_khusus = [...new Set(hotKeywords.filter(has))]

  return {
    jumlah_pax: extractPax(normText, tokens),
    package_id,
    prioritas,
    request_khusus,
  }
}

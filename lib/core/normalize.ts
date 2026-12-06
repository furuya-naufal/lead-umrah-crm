// 5a. normalize(text) — merapikan teks chat sebelum dicocokkan.
// Fungsi murni (tanpa DB). Dipakai oleh extractFields & matchTemplates.

export type NormalizeOptions = {
  /** Light suffix stripping -nya/-lah/-kah (default true). false = varian V1 exact. */
  stripSuffix?: boolean
}

export type Normalized = {
  /** Token digabung dengan satu spasi. */
  text: string
  tokens: string[]
}

const SUFFIXES = ["nya", "lah", "kah"] as const
const MIN_LENGTH_TO_STRIP = 6 // "token > 5 huruf"
const ONLY_LETTERS = /^\p{L}+$/u

/** Potong satu akhiran -nya/-lah/-kah dari token huruf yang panjangnya > 5. */
function stripSuffix(token: string): string {
  if (token.length < MIN_LENGTH_TO_STRIP || !ONLY_LETTERS.test(token)) return token
  const suffix = SUFFIXES.find((s) => token.endsWith(s))
  return suffix ? token.slice(0, -suffix.length) : token
}

export function normalize(text: string, options: NormalizeOptions = {}): Normalized {
  const { stripSuffix: doStrip = true } = options

  const tokens = text
    .normalize("NFKC") // 1. Unicode NFKC
    .toLowerCase() //      + huruf kecil
    .replace(/[^\p{L}\p{N}\s]/gu, " ") // 2. buang emoji & tanda baca (angka dipertahankan)
    .split(/\s+/) // 3. rapikan spasi, pecah jadi token
    .filter(Boolean)
    .map((t) => (doStrip ? stripSuffix(t) : t)) // 4. light suffix stripping (opsional)

  return { text: tokens.join(" "), tokens }
}

/** Normalisasi keyword/frasa dengan aturan yang SAMA seperti pesan. */
export function toPhrase(phrase: string, options: NormalizeOptions = {}): string[] {
  return normalize(phrase, options).tokens
}

/**
 * Frasa cocok jika SELURUH tokennya muncul berurutan di pesan
 * (batas kata, bukan substring: "dp" tidak cocok dengan "dpr").
 */
export function containsPhrase(tokens: readonly string[], phrase: readonly string[]): boolean {
  if (phrase.length === 0 || phrase.length > tokens.length) return false
  for (let i = 0; i <= tokens.length - phrase.length; i++) {
    if (phrase.every((p, j) => tokens[i + j] === p)) return true
  }
  return false
}

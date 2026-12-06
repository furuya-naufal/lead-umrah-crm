// Metrik evaluasi (docs/system-design.md 5f + eval/smart-reply/README.md). Fungsi murni.

const NONE = "none"
const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b)

export type TopOnePair = { expected: string; predicted: string }

export type TopOneMetrics = {
  total: number
  /** Prediksi bukan-none yang sama dengan label. */
  correct: number
  /** Jumlah prediksi bukan-none. */
  predictedPositive: number
  /** Jumlah label bukan-none. */
  actualPositive: number
  precision: number
  recall: number
  f1: number
  /** Label none yang tetap diberi saran. */
  falsePositiveOnNone: number
  noneTotal: number
  /** Semua pesan yang benar, termasuk none → none. */
  accuracy: number
}

/**
 * Top-1: prediksi = template skor tertinggi, atau "none" jika tidak ada skor ≥ 1.
 * Precision = benar / prediksi bukan-none · Recall = benar / label bukan-none · F1.
 */
export function topOneMetrics(pairs: readonly TopOnePair[]): TopOneMetrics {
  let correct = 0
  let predictedPositive = 0
  let actualPositive = 0
  let falsePositiveOnNone = 0
  let noneTotal = 0
  let exact = 0

  for (const { expected, predicted } of pairs) {
    if (predicted === expected) exact++
    if (predicted !== NONE) predictedPositive++
    if (expected !== NONE) actualPositive++
    if (expected === NONE) {
      noneTotal++
      if (predicted !== NONE) falsePositiveOnNone++
    } else if (predicted === expected) {
      correct++
    }
  }

  const precision = ratio(correct, predictedPositive)
  const recall = ratio(correct, actualPositive)
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall)

  return {
    total: pairs.length,
    correct,
    predictedPositive,
    actualPositive,
    precision,
    recall,
    f1,
    falsePositiveOnNone,
    noneTotal,
    accuracy: ratio(exact, pairs.length),
  }
}

export type HitItem = { expected: string; acceptable: readonly string[]; suggestions: readonly string[] }

/** Hit@k untuk label bukan-none: benar jika label atau salah satu also_acceptable ada di k saran teratas. */
export function hitAtK(items: readonly HitItem[], k: number) {
  const scored = items.filter((i) => i.expected !== NONE)
  const hits = scored.filter((i) => {
    const top = i.suggestions.slice(0, k)
    return top.includes(i.expected) || i.acceptable.some((a) => top.includes(a))
  }).length
  return { hits, total: scored.length, rate: ratio(hits, scored.length) }
}

export type FieldValues = {
  jumlah_pax: number | null
  jenis_paket: string | null
  prioritas: readonly string[]
  request_khusus: readonly string[]
}

export type FieldScore = { correct: number; total: number; accuracy: number }

const sameSet = (a: readonly string[], b: readonly string[]) => {
  const sa = new Set(a)
  const sb = new Set(b)
  return sa.size === sb.size && [...sa].every((x) => sb.has(x))
}

/** Akurasi ekstraksi per kolom. Prioritas & request khusus dibandingkan sebagai himpunan. */
export function fieldAccuracy(
  items: readonly { expected: FieldValues; actual: FieldValues }[],
): Record<keyof FieldValues, FieldScore> {
  const score = (isEqual: (e: FieldValues, a: FieldValues) => boolean): FieldScore => {
    const correct = items.filter((i) => isEqual(i.expected, i.actual)).length
    return { correct, total: items.length, accuracy: ratio(correct, items.length) }
  }
  return {
    jumlah_pax: score((e, a) => e.jumlah_pax === a.jumlah_pax),
    jenis_paket: score((e, a) => e.jenis_paket === a.jenis_paket),
    prioritas: score((e, a) => sameSet(e.prioritas, a.prioritas)),
    request_khusus: score((e, a) => sameSet(e.request_khusus, a.request_khusus)),
  }
}

import { describe, expect, it } from "vitest"

import { fieldAccuracy, hitAtK, topOneMetrics } from "./metrics"

describe("topOneMetrics (precision/recall/F1 top-1)", () => {
  // Contoh kecil dihitung manual:
  // 1. T1 → T1  benar
  // 2. T1 → T2  salah (prediksi bukan-none, label bukan-none)
  // 3. T2 → none  terlewat
  // 4. none → T1  false positive pada none
  // 5. none → none  benar (tidak dihitung di P/R)
  const pairs = [
    { expected: "T1", predicted: "T1" },
    { expected: "T1", predicted: "T2" },
    { expected: "T2", predicted: "none" },
    { expected: "none", predicted: "T1" },
    { expected: "none", predicted: "none" },
  ]
  const m = topOneMetrics(pairs)

  it("menghitung komponen dasar", () => {
    expect(m.correct).toBe(1) // hanya #1
    expect(m.predictedPositive).toBe(3) // #1, #2, #4
    expect(m.actualPositive).toBe(3) // #1, #2, #3
    expect(m.noneTotal).toBe(2)
    expect(m.falsePositiveOnNone).toBe(1) // #4
    expect(m.total).toBe(5)
  })

  it("precision = benar / prediksi bukan-none, recall = benar / label bukan-none", () => {
    expect(m.precision).toBeCloseTo(1 / 3)
    expect(m.recall).toBeCloseTo(1 / 3)
    expect(m.f1).toBeCloseTo(1 / 3)
  })

  it("akurasi keseluruhan termasuk none yang benar", () => {
    expect(m.accuracy).toBeCloseTo(2 / 5) // #1 dan #5
  })

  it("F1 = 2PR/(P+R) untuk P ≠ R", () => {
    const r = topOneMetrics([
      { expected: "T1", predicted: "T1" },
      { expected: "T2", predicted: "none" },
    ])
    expect(r.precision).toBe(1)
    expect(r.recall).toBe(0.5)
    expect(r.f1).toBeCloseTo((2 * 1 * 0.5) / 1.5)
  })

  it("tanpa prediksi / tanpa data → 0, bukan NaN", () => {
    const r = topOneMetrics([{ expected: "T1", predicted: "none" }])
    expect(r.precision).toBe(0)
    expect(r.recall).toBe(0)
    expect(r.f1).toBe(0)
    const empty = topOneMetrics([])
    expect(empty.precision).toBe(0)
    expect(empty.accuracy).toBe(0)
  })
})

describe("hitAtK", () => {
  const items = [
    { expected: "T1", acceptable: [], suggestions: ["T2", "T1"] }, // hit (posisi 2)
    { expected: "T3", acceptable: ["T4"], suggestions: ["T4"] }, // hit lewat also_acceptable
    { expected: "T5", acceptable: [], suggestions: ["T1", "T2", "T3", "T5"] }, // di luar top-3 → miss
    { expected: "T6", acceptable: [], suggestions: [] }, // miss
    { expected: "none", acceptable: [], suggestions: ["T1"] }, // label none tidak dihitung
  ]

  it("hanya label bukan-none yang dihitung; also_acceptable diterima", () => {
    const r = hitAtK(items, 3)
    expect(r.total).toBe(4)
    expect(r.hits).toBe(2)
    expect(r.rate).toBe(0.5)
  })

  it("k lebih besar menangkap saran di posisi lebih bawah", () => {
    expect(hitAtK(items, 4).hits).toBe(3)
    expect(hitAtK(items, 1).hits).toBe(1)
  })

  it("tanpa data → rate 0", () => {
    expect(hitAtK([], 3).rate).toBe(0)
  })
})

describe("fieldAccuracy (ekstraksi per kolom)", () => {
  const items = [
    {
      expected: { jumlah_pax: 2, jenis_paket: "Reguler", prioritas: ["Harga"], request_khusus: [] },
      actual: { jumlah_pax: 2, jenis_paket: "Reguler", prioritas: ["Harga"], request_khusus: [] },
    },
    {
      expected: { jumlah_pax: null, jenis_paket: null, prioritas: ["Harga", "Jadwal"], request_khusus: ["lansia"] },
      // prioritas urutan beda tetap benar (dibandingkan sebagai himpunan)
      actual: { jumlah_pax: 4, jenis_paket: null, prioritas: ["Jadwal", "Harga"], request_khusus: [] },
    },
  ]
  const r = fieldAccuracy(items)

  it("akurasi per kolom", () => {
    expect(r.jumlah_pax).toEqual({ correct: 1, total: 2, accuracy: 0.5 })
    expect(r.jenis_paket).toEqual({ correct: 2, total: 2, accuracy: 1 })
    expect(r.prioritas).toEqual({ correct: 2, total: 2, accuracy: 1 })
    expect(r.request_khusus).toEqual({ correct: 1, total: 2, accuracy: 0.5 })
  })

  it("himpunan beda isi = salah", () => {
    const x = fieldAccuracy([
      {
        expected: { jumlah_pax: null, jenis_paket: null, prioritas: ["Harga"], request_khusus: [] },
        actual: { jumlah_pax: null, jenis_paket: null, prioritas: ["Harga", "Fasilitas"], request_khusus: [] },
      },
    ])
    expect(x.prioritas.correct).toBe(0)
  })
})

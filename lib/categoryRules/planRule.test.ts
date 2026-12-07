import { describe, expect, it } from "vitest"

import {
  groupRules,
  MAX_RULE_KEYWORDS,
  planRuleCreate,
  planRuleUpdate,
  type RuleRow,
} from "./planRule"

// Semua data FIKTIF (aturan 5).
const completeness: RuleRow = {
  id: "r1",
  nama: "Data lengkap → WARM",
  rule_type: "completeness",
  target_kategori: "WARM",
  config: { fields: ["nama", "package_id", "jumlah_pax"] },
  priority: 1,
  aktif: true,
}
const hot: RuleRow = {
  id: "r2",
  nama: "Request khusus → saran HOT",
  rule_type: "keyword",
  target_kategori: "HOT",
  config: { keywords: ["1 kamar", "kursi roda"] },
  priority: 2,
  aktif: true,
}
const warm: RuleRow = {
  id: "r3",
  nama: "Keyword minat → WARM",
  rule_type: "keyword",
  target_kategori: "WARM",
  config: { keywords: [] },
  priority: 3,
  aktif: true,
}

describe("groupRules", () => {
  it("memilih aturan kelengkapan, keyword HOT, dan keyword WARM", () => {
    expect(groupRules([warm, completeness, hot])).toEqual({ completeness, hot, warm })
  })
  it("aturan yang tidak ada → undefined", () => {
    expect(groupRules([completeness])).toEqual({ completeness, hot: undefined, warm: undefined })
    expect(groupRules([])).toEqual({ completeness: undefined, hot: undefined, warm: undefined })
  })
})

describe("planRuleUpdate", () => {
  it("nyalakan/matikan → hanya kolom aktif", () => {
    expect(planRuleUpdate(hot, { aktif: false })).toEqual({ ok: true, patch: { aktif: false } })
  })
  it("aktif yang sama dengan sekarang → tidak ada perubahan", () => {
    expect(planRuleUpdate(hot, { aktif: true })).toMatchObject({ ok: false, code: "no_change" })
  })
  it("kata kunci dirapikan (spasi, duplikat tanpa peduli huruf) dan config lain dipertahankan", () => {
    const withExtra: RuleRow = { ...hot, config: { keywords: ["a"], catatan: "x" } }
    const r = planRuleUpdate(withExtra, { keywords: ["  Kursi   Roda ", "kursi roda", "lansia"] })
    expect(r).toEqual({ ok: true, patch: { config: { keywords: ["Kursi Roda", "lansia"], catatan: "x" } } })
  })
  it("kata kunci sama persis dengan sekarang → tidak ada perubahan", () => {
    expect(planRuleUpdate(hot, { keywords: ["1 kamar", "kursi roda"] })).toMatchObject({ ok: false, code: "no_change" })
  })
  it("daftar kosong diperbolehkan (WARM bawaan kosong; HOT kosong = tanpa saran)", () => {
    expect(planRuleUpdate(hot, { keywords: [] })).toEqual({ ok: true, patch: { config: { keywords: [] } } })
  })
  it("kata kunci + aktif sekaligus", () => {
    const r = planRuleUpdate(warm, { keywords: ["saya minat"], aktif: false })
    expect(r).toEqual({ ok: true, patch: { config: { keywords: ["saya minat"] }, aktif: false } })
  })
  it("aturan kelengkapan: kata kunci ditolak, on/off boleh", () => {
    expect(planRuleUpdate(completeness, { keywords: ["x"] })).toMatchObject({ ok: false, code: "invalid_rule" })
    expect(planRuleUpdate(completeness, { aktif: false })).toEqual({ ok: true, patch: { aktif: false } })
  })
  it("tanpa kolom apa pun ditolak", () => {
    expect(planRuleUpdate(hot, {})).toMatchObject({ ok: false, code: "no_change" })
  })
  it("terlalu banyak / terlalu panjang ditolak", () => {
    const many = Array.from({ length: MAX_RULE_KEYWORDS + 1 }, (_, i) => `kata${i}`)
    expect(planRuleUpdate(warm, { keywords: many })).toMatchObject({ ok: false, code: "invalid_keywords" })
    expect(planRuleUpdate(warm, { keywords: ["a".repeat(61)] })).toMatchObject({ ok: false, code: "invalid_keywords" })
  })
  it("kata kunci yang hilang setelah dinormalkan (hanya tanda baca/emoji) ditolak", () => {
    const r = planRuleUpdate(warm, { keywords: ["!!!"] })
    expect(r).toMatchObject({ ok: false, code: "invalid_keywords" })
    expect(r.ok === false && r.message).toContain("!!!")
    expect(planRuleUpdate(warm, { keywords: ["🙂"] })).toMatchObject({ ok: false, code: "invalid_keywords" })
  })
})

describe("planRuleCreate", () => {
  it("WARM belum ada → baris baru dengan nama & prioritas bawaan", () => {
    const r = planRuleCreate("WARM", ["Saya minat"], [completeness, hot])
    expect(r).toEqual({
      ok: true,
      insert: {
        nama: "Keyword minat → WARM",
        rule_type: "keyword",
        target_kategori: "WARM",
        config: { keywords: ["Saya minat"] },
        priority: 3,
        aktif: true,
      },
    })
  })
  it("HOT belum ada → prioritas 2", () => {
    const r = planRuleCreate("HOT", ["lansia"], [completeness])
    expect(r.ok && r.insert).toMatchObject({ target_kategori: "HOT", priority: 2, nama: "Request khusus → saran HOT" })
  })
  it("sudah ada aturan keyword untuk target itu → ditolak (ubah yang ada)", () => {
    expect(planRuleCreate("WARM", ["x"], [warm])).toMatchObject({ ok: false, code: "duplicate" })
    expect(planRuleCreate("HOT", ["x"], [hot])).toMatchObject({ ok: false, code: "duplicate" })
  })
  it("kata kunci divalidasi sama seperti ubah", () => {
    expect(planRuleCreate("WARM", ["!!!"], [])).toMatchObject({ ok: false, code: "invalid_keywords" })
  })
})

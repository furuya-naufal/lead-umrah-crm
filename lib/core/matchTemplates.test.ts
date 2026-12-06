import { describe, expect, it } from "vitest"

import { fillTemplate, matchTemplates, type MatchableTemplate } from "./matchTemplates"

// Template contoh buatan sendiri (BUKAN dari eval/smart-reply).
const tpl = (id: string, keywords: string[], over: Partial<MatchableTemplate> = {}): MatchableTemplate => ({
  id,
  keywords,
  ...over,
})

const KOTA = tpl("kota", ["berangkat dari", "dari kota", "keberangkatan"])
const HARGA = tpl("harga", ["harga", "biaya", "berapa", "brp"])
const DURASI = tpl("durasi", ["berapa hari", "lama perjalanan"])
const VISA = tpl("visa", ["visa", "paspor"])
const ALL = [KOTA, HARGA, DURASI, VISA]

const ids = (message: string, templates = ALL, opts = {}) =>
  matchTemplates(message, templates, opts).map((m) => m.template.id)

describe("matchTemplates (5e) — pencocokan", () => {
  it("keyword frasa cocok bila token berurutan", () => {
    expect(ids("mau berangkat dari kota mana kak")).toEqual(["kota"])
  })

  it("batas kata, bukan substring: 'dp' tidak cocok 'dpr', 'visa' tidak cocok 'visaku'", () => {
    expect(ids("dpr", [tpl("dp", ["dp"])])).toEqual([])
    expect(ids("visaku hilang")).toEqual([])
  })

  it("tidak ada keyword cocok → array kosong", () => {
    expect(ids("assalamualaikum kak")).toEqual([])
    expect(ids("")).toEqual([])
  })

  it("pesan dinormalisasi: huruf besar, emoji, tanda baca", () => {
    expect(ids("HARGA?? 🙏")).toEqual(["harga"])
  })

  it("template nonaktif tidak disarankan", () => {
    expect(ids("harga brp", [{ ...HARGA, aktif: false }])).toEqual([])
  })

  it("keyword kosong diabaikan", () => {
    expect(ids("apa saja", [tpl("x", ["", "  ", "!!"])])).toEqual([])
  })
})

describe("matchTemplates (5e) — skor & urutan", () => {
  it("skor = Σ jumlah token tiap keyword yang cocok", () => {
    const [m] = matchTemplates("berangkat dari kota mana", [KOTA])
    // "berangkat dari" (2) + "dari kota" (2)
    expect(m.score).toBe(4)
    expect(m.matchedKeywords).toEqual(["berangkat dari", "dari kota"])
  })

  it("frasa panjang lebih spesifik: 'berapa hari' (2) mengalahkan 'berapa' (1)", () => {
    const result = matchTemplates("paketnya berapa hari kak", ALL)
    expect(result.map((m) => [m.template.id, m.score])).toEqual([
      ["durasi", 2],
      ["harga", 1],
    ])
  })

  it("keyword yang sama muncul berkali-kali di pesan tetap dihitung sekali", () => {
    const [m] = matchTemplates("harga harga harga", [HARGA])
    expect(m.score).toBe(1)
  })

  it("keyword ganda setelah normalisasi dihitung sekali ('harga' & 'harganya')", () => {
    const [m] = matchTemplates("harga", [tpl("h", ["harga", "harganya"])])
    expect(m.score).toBe(1)
  })

  it("skor sama → usage_count lebih besar didahulukan", () => {
    const a = tpl("a", ["paket"], { usage_count: 1 })
    const b = tpl("b", ["paket"], { usage_count: 9 })
    expect(ids("paket apa", [a, b])).toEqual(["b", "a"])
  })

  it("skor & usage_count sama → urutan asli dipertahankan", () => {
    const a = tpl("a", ["paket"])
    const b = tpl("b", ["paket"])
    expect(ids("paket apa", [a, b])).toEqual(["a", "b"])
  })

  it("maksimal 3 saran (default), bisa diatur lewat limit", () => {
    const many = ["a", "b", "c", "d", "e"].map((id) => tpl(id, ["paket"]))
    expect(ids("paket", many)).toHaveLength(3)
    expect(ids("paket", many, { limit: 5 })).toHaveLength(5)
    expect(ids("paket", many, { limit: 1 })).toEqual(["a"])
  })
})

describe("matchTemplates — opsi stripSuffix (ablation V1 exact vs V2)", () => {
  it("V2 (default, stripSuffix on): 'harganya' cocok dengan keyword 'harga'", () => {
    expect(ids("harganya brp")).toEqual(["harga"])
    expect(ids("berangkatnya dari mana", [KOTA])).toEqual(["kota"])
  })

  it("V1 (stripSuffix off): hanya kecocokan persis", () => {
    expect(ids("harganya", ALL, { stripSuffix: false })).toEqual([])
    expect(ids("berangkatnya dari mana", [KOTA], { stripSuffix: false })).toEqual([])
    expect(ids("harga", ALL, { stripSuffix: false })).toEqual(["harga"])
  })

  it("keyword juga dinormalisasi dengan opsi yang sama", () => {
    const t = [tpl("h", ["hotelnya"])]
    expect(ids("hotel bintang 5", t)).toEqual(["h"]) // V2: "hotelnya" → "hotel"
    expect(ids("hotel bintang 5", t, { stripSuffix: false })).toEqual([])
  })
})

describe("fillTemplate (5e langkah 5) — isi {nama} & {paket}", () => {
  it("variabel terisi", () => {
    expect(fillTemplate("Halo Kak {nama}, paket {paket} tersedia.", { nama: "Budi", paket: "Reguler" })).toBe(
      "Halo Kak Budi, paket Reguler tersedia.",
    )
  })

  it("variabel kosong dihapus rapi (tanpa spasi ganda / spasi sebelum tanda baca)", () => {
    expect(fillTemplate("Keberangkatan dari Jakarta {nama}, Terminal 3.", { nama: null })).toBe(
      "Keberangkatan dari Jakarta, Terminal 3.",
    )
    expect(fillTemplate("Baik Kak {nama}.", {})).toBe("Baik Kak.")
    expect(fillTemplate("Untuk paket {paket} harga mulai Rp xx juta", { paket: "  " })).toBe(
      "Untuk paket harga mulai Rp xx juta",
    )
  })

  it("variabel muncul lebih dari sekali", () => {
    expect(fillTemplate("{nama}, ya {nama}", { nama: "Sari" })).toBe("Sari, ya Sari")
  })

  it("placeholder lain dibiarkan apa adanya", () => {
    expect(fillTemplate("Harga {harga} untuk {nama}", { nama: "Budi" })).toBe("Harga {harga} untuk Budi")
  })

  it("baris baru dipertahankan", () => {
    expect(fillTemplate("Halo {nama}\nRincian terlampir.", { nama: "Budi" })).toBe("Halo Budi\nRincian terlampir.")
  })
})

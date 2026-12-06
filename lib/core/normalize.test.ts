import { describe, expect, it } from "vitest"

import { containsPhrase, normalize, toPhrase } from "./normalize"

describe("normalize (5a)", () => {
  it("huruf kecil + token per spasi", () => {
    expect(normalize("Assalamualaikum Kak").tokens).toEqual(["assalamualaikum", "kak"])
  })

  it("buang emoji & tanda baca, angka dipertahankan", () => {
    expect(normalize("Brp kak?? 🙏").tokens).toEqual(["brp", "kak"])
    expect(normalize("utk 4 org, ok!").tokens).toEqual(["utk", "4", "org", "ok"])
    expect(normalize("Rp 35.000.000").tokens).toEqual(["rp", "35", "000", "000"])
  })

  it("tanda hubung & garis miring jadi pemisah token", () => {
    expect(normalize("kira-kira").tokens).toEqual(["kira", "kira"])
    expect(normalize("cairo/reguler").tokens).toEqual(["cairo", "reguler"])
  })

  it("angka ulang gaya chat tetap utuh (kira2)", () => {
    expect(normalize("kira2 brp").tokens).toEqual(["kira2", "brp"])
  })

  it("Unicode NFKC: huruf lebar penuh dirapikan", () => {
    expect(normalize("ＨＯＴＥＬ").tokens).toEqual(["hotel"])
  })

  it("spasi ganda, tab, baris baru dirapikan", () => {
    const r = normalize("  hotel \t\n  dekat   masjid  ")
    expect(r.tokens).toEqual(["hotel", "dekat", "masjid"])
    expect(r.text).toBe("hotel dekat masjid")
  })

  it("teks kosong / hanya emoji → tanpa token", () => {
    expect(normalize("").tokens).toEqual([])
    expect(normalize("🙏🙏 !!").tokens).toEqual([])
  })

  describe("light suffix stripping (default aktif)", () => {
    it("token > 5 huruf berakhiran -nya / -lah / -kah dipotong", () => {
      expect(normalize("berangkatnya").tokens).toEqual(["berangkat"])
      expect(normalize("hotelnya").tokens).toEqual(["hotel"])
      expect(normalize("harganya").tokens).toEqual(["harga"])
      expect(normalize("berapakah").tokens).toEqual(["berapa"])
      expect(normalize("bisalah").tokens).toEqual(["bisa"])
    })

    it("token ≤ 5 huruf tidak dipotong", () => {
      expect(normalize("punya").tokens).toEqual(["punya"]) // 5 huruf
      expect(normalize("salah").tokens).toEqual(["salah"]) // 5 huruf
      expect(normalize("nya").tokens).toEqual(["nya"])
    })

    it("hanya dipotong sekali", () => {
      expect(normalize("harganyanya").tokens).toEqual(["harganya"])
    })

    it("token berisi angka tidak dipotong", () => {
      expect(normalize("paket2nya").tokens).toEqual(["paket2nya"])
    })

    it("keterbatasan (didokumentasikan): kata dasar yang kebetulan berakhiran -lah ikut terpotong", () => {
      expect(normalize("insyaallah").tokens).toEqual(["insyaal"])
    })
  })

  it("stripSuffix: false → token apa adanya (varian V1 exact)", () => {
    expect(normalize("berangkatnya hotelnya", { stripSuffix: false }).tokens).toEqual([
      "berangkatnya",
      "hotelnya",
    ])
  })
})

describe("containsPhrase (batas kata, berurutan)", () => {
  const tokens = normalize("mau tanya berangkat dari kota mana").tokens

  it("frasa cocok bila semua tokennya muncul berurutan", () => {
    expect(containsPhrase(tokens, toPhrase("berangkat dari"))).toBe(true)
    expect(containsPhrase(tokens, toPhrase("dari kota"))).toBe(true)
  })

  it("urutan terbalik / terpisah tidak cocok", () => {
    expect(containsPhrase(tokens, toPhrase("dari berangkat"))).toBe(false)
    expect(containsPhrase(tokens, toPhrase("berangkat kota"))).toBe(false)
  })

  it("batas kata, bukan substring: 'dp' tidak cocok dengan 'dpr'", () => {
    const t = normalize("rapat dpr kemarin").tokens
    expect(containsPhrase(t, toPhrase("dp"))).toBe(false)
    expect(containsPhrase(normalize("dp nya berapa").tokens, toPhrase("dp"))).toBe(true)
  })

  it("frasa kosong tidak pernah cocok", () => {
    expect(containsPhrase(tokens, toPhrase(""))).toBe(false)
    expect(containsPhrase(tokens, toPhrase("!!"))).toBe(false)
  })

  it("frasa dinormalisasi dengan aturan yang sama (keyword 'Hotelnya' = 'hotel')", () => {
    expect(containsPhrase(normalize("hotel bintang 5").tokens, toPhrase("Hotelnya"))).toBe(true)
  })
})

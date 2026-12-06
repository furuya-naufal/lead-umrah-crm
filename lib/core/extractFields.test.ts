import { describe, expect, it } from "vitest"

import { extractFields, type PackageOption } from "./extractFields"

// Paket default (5b) — data contoh, bukan dari dataset uji.
const PACKAGES: PackageOption[] = [
  { id: "p-hemat", nama: "Hemat / Promo", keywords: ["hemat", "promo", "murah"] },
  { id: "p-reguler", nama: "Reguler", keywords: ["reguler", "regular"] },
  { id: "p-dubai", nama: "Plus Dubai", keywords: ["dubai"] },
  { id: "p-turkey", nama: "Plus Turkey", keywords: ["turki", "turkey"] },
  { id: "p-cairo", nama: "Plus Cairo", keywords: ["cairo", "kairo", "mesir"] },
  { id: "p-haji", nama: "Haji", keywords: ["haji", "badal haji"] },
]

// Keyword request khusus (seed category_rules HOT).
const HOT = [
  "1 kamar", "satu kamar", "sekamar", "kamar quad", "kamar triple",
  "hotel dekat", "dekat masjid", "kursi roda", "lansia", "bayi", "upgrade",
]

const ex = (text: string) => extractFields(text, PACKAGES, HOT)

describe("extractFields (5b) — Jumlah Pax", () => {
  it.each([
    ["utk 4 org kak", 4],
    ["kami 2 orang", 2],
    ["berangkat 3 orng", 3],
    ["paket 10 pax", 10],
    ["rombongan 12 jamaah", 12],
    ["untuk 5 jemaah", 5],
    ["4org saja", 4],
    ["2 orangnya dewasa", 2],
  ])("%s → %i", (text, pax) => {
    expect(ex(text).jumlah_pax).toBe(pax)
  })

  it.each([
    ["kami berdua", 2],
    ["rencana bertiga sama anak", 3],
    ["berempat kak", 4],
    ["saya sendirian", 1],
  ])("kata bilangan: %s → %i", (text, pax) => {
    expect(ex(text).jumlah_pax).toBe(pax)
  })

  it("angka tanpa satuan orang tidak dihitung", () => {
    expect(ex("paket 9 hari").jumlah_pax).toBeNull()
    expect(ex("harga 35 juta").jumlah_pax).toBeNull()
  })

  it("'keluarga' = belum diketahui (null), agen yang isi angka", () => {
    expect(ex("mau umroh sekeluarga").jumlah_pax).toBeNull()
    expect(ex("1 keluarga").jumlah_pax).toBeNull()
  })

  it("kalimat kompleks tidak dipaksa jadi angka", () => {
    expect(ex("saya, istri, anak 7 th dan 1 th 10 bln").jumlah_pax).toBeNull()
  })

  it("dua angka pax yang berbeda → null (ambigu, agen yang isi)", () => {
    expect(ex("2 org dewasa dan 1 org anak").jumlah_pax).toBeNull()
  })

  it("angka sama disebut dua kali tetap terbaca", () => {
    expect(ex("kami berdua, jadi 2 orang").jumlah_pax).toBe(2)
  })

  it("0 orang diabaikan", () => {
    expect(ex("0 orang").jumlah_pax).toBeNull()
  })
})

describe("extractFields (5b) — Jenis Paket", () => {
  it.each([
    ["yg turki masih ada?", "p-turkey"],
    ["paket TURKEY kak", "p-turkey"],
    ["umroh reguler", "p-reguler"],
    ["yang promo aja", "p-hemat"],
    ["plus mesir", "p-cairo"],
    ["info badal haji", "p-haji"],
    ["paket dubainya gimana", "p-dubai"],
  ])("%s → %s", (text, id) => {
    expect(ex(text).package_id).toBe(id)
  })

  it("tidak menyebut paket → null", () => {
    expect(ex("assalamualaikum kak").package_id).toBeNull()
  })

  it("KEPUTUSAN 6 Des: cocok dengan 2+ paket → dibiarkan kosong (agen yang isi)", () => {
    expect(ex("turki atau dubai ya kak").package_id).toBeNull()
    expect(ex("cairo/reguler").package_id).toBeNull()
  })

  it("dua keyword dari paket yang sama tetap terbaca (bukan ambigu)", () => {
    expect(ex("haji atau badal haji").package_id).toBe("p-haji")
  })

  it("batas kata: 'turkiye' tidak dianggap 'turki'", () => {
    expect(ex("turkiye").package_id).toBeNull()
  })
})

describe("extractFields (5b) — Prioritas (multi)", () => {
  it("Harga", () => {
    expect(ex("brp kak").prioritas).toEqual(["Harga"])
    expect(ex("bisa dp dulu?").prioritas).toEqual(["Harga"])
    expect(ex("bisa cicil").prioritas).toEqual(["Harga"])
  })

  it("Jadwal: jadwal / kapan / nama bulan lengkap", () => {
    expect(ex("jadwalnya kapan").prioritas).toEqual(["Jadwal"])
    expect(ex("rencana bulan Maret").prioritas).toEqual(["Jadwal"])
    expect(ex("berangkat desember").prioritas).toEqual(["Jadwal"])
  })

  it("keterbatasan (keputusan 6 Des): singkatan bulan tidak dikenali", () => {
    expect(ex("berangkat des").prioritas).toEqual([])
    expect(ex("rencana mar").prioritas).toEqual([])
  })

  it("Fasilitas (termasuk akhiran -nya)", () => {
    expect(ex("hotelnya dkt masjid?").prioritas).toEqual(["Fasilitas"])
    expect(ex("pesawatnya apa").prioritas).toEqual(["Fasilitas"])
  })

  it("beberapa prioritas sekaligus, urutan tetap Jadwal · Harga · Fasilitas", () => {
    expect(ex("hotel bagus, harga brp, kapan berangkat").prioritas).toEqual(["Jadwal", "Harga", "Fasilitas"])
  })

  it("batas kata: 'dpr' bukan 'dp'", () => {
    expect(ex("kantor dpr").prioritas).toEqual([])
  })
})

describe("extractFields (5b) — Request khusus (keyword HOT)", () => {
  it("frasa keyword HOT terbaca, dikembalikan sesuai teks keyword", () => {
    expect(ex("1 keluarga 1 kamar ya").request_khusus).toEqual(["1 kamar"])
    expect(ex("ibu pakai kursi roda").request_khusus).toEqual(["kursi roda"])
  })

  it("beberapa keyword, urutan mengikuti daftar keyword", () => {
    expect(ex("ada lansia, minta hotel dekat masjid").request_khusus).toEqual([
      "hotel dekat",
      "dekat masjid",
      "lansia",
    ])
  })

  it("tidak ada keyword HOT → array kosong", () => {
    expect(ex("harga brp").request_khusus).toEqual([])
  })

  it("daftar keyword HOT kosong → tidak ada request khusus", () => {
    expect(extractFields("1 kamar", PACKAGES, []).request_khusus).toEqual([])
  })
})

describe("extractFields — opsi stripSuffix", () => {
  it("stripSuffix: false → 'hotelnya' tidak dikenali sebagai 'hotel'", () => {
    expect(extractFields("hotelnya", PACKAGES, HOT, { stripSuffix: false }).prioritas).toEqual([])
    expect(extractFields("hotelnya", PACKAGES, HOT).prioritas).toEqual(["Fasilitas"])
  })
})

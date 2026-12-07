import { describe, expect, it } from "vitest"

import {
  activeFilterCount,
  buildPackageOptions,
  buildRekap,
  EMPTY_FILTER,
  filterRekap,
  isRangeInvalid,
  NO_PACKAGE,
  toRekapRow,
  type RekapFilter,
  type RekapLeadRow,
} from "./rekap"

// Semua data DUMMY (aturan 5).
const row = (over: Partial<RekapLeadRow> = {}): RekapLeadRow => ({
  id: "a",
  nama: "Bu Siti (dummy)",
  no_telp: "6281200000001",
  tanggal_masuk: "2026-12-03T05:00:00Z", // 3 Des 12.00 WIB
  package_id: "p1",
  jumlah_pax: 2,
  daerah: "Bekasi",
  sumber: "Referral",
  kategori: "WARM",
  prioritas: ["Jadwal", "Harga"],
  keterangan: "Mau berangkat Maret",
  tahap: "Dihubungi",
  field_sources: { nama: "auto", jumlah_pax: "manual", prioritas: "auto" },
  packages: { nama: "Reguler" },
  ...over,
})
const f = (over: Partial<RekapFilter> = {}): RekapFilter => ({ ...EMPTY_FILTER, ...over })
const ids = (rows: { id: string }[]) => rows.map((r) => r.id)

describe("toRekapRow", () => {
  it("memetakan kolom, format telp dan tanggal WIB", () => {
    const r = toRekapRow(row())
    expect(r).toMatchObject({
      nama: "Bu Siti (dummy)",
      noTelp: "6281200000001",
      noTelpLabel: "+62 812-0000-0001",
      jenisPaket: "Reguler",
      jumlahPax: 2,
      daerah: "Bekasi",
      sumber: "Referral",
      kategori: "WARM",
      prioritas: "Jadwal, Harga",
      keterangan: "Mau berangkat Maret",
    })
    expect(r.tanggalMasukLabel).toBe("3 Des 2026")
  })
  it("tanggal dekat tengah malam dibaca hari WIB, bukan UTC", () => {
    // 2 Des 20.00 UTC = 3 Des 03.00 WIB
    expect(toRekapRow(row({ tanggal_masuk: "2026-12-02T20:00:00Z" })).tanggalMasukLabel).toBe("3 Des 2026")
  })
  it("kosong/spasi → null; prioritas kosong → null; tanpa paket → null", () => {
    const r = toRekapRow(row({ nama: "  ", daerah: "", keterangan: null, prioritas: [], packages: null, package_id: null, jumlah_pax: null, sumber: null }))
    expect(r).toMatchObject({ nama: null, daerah: null, keterangan: null, prioritas: null, jenisPaket: null, jumlahPax: null, sumber: null })
  })
  it("prioritas null (data lama) tidak error", () => {
    expect(toRekapRow(row({ prioritas: null })).prioritas).toBeNull()
  })
  it("badge otomatis hanya untuk sumber auto DAN kolom terisi", () => {
    expect(toRekapRow(row()).auto).toEqual({ nama: true, prioritas: true }) // jumlah_pax manual → bukan auto
    expect(toRekapRow(row({ nama: null })).auto).toEqual({ prioritas: true }) // auto tapi kosong → tidak ditandai
  })
  it("field_sources aneh tidak error", () => {
    expect(toRekapRow(row({ field_sources: null })).auto).toEqual({})
    expect(toRekapRow(row({ field_sources: ["nama"] })).auto).toEqual({})
  })
  it("package_id → auto ditandai di kolom jenisPaket", () => {
    expect(toRekapRow(row({ field_sources: { package_id: "auto" } })).auto).toEqual({ jenisPaket: true })
  })
})

describe("buildRekap", () => {
  it("terbaru di atas; seri → id; tidak mengubah masukan", () => {
    const input = [
      row({ id: "lama", tanggal_masuk: "2026-12-01T00:00:00Z" }),
      row({ id: "b2", tanggal_masuk: "2026-12-05T00:00:00Z" }),
      row({ id: "b1", tanggal_masuk: "2026-12-05T00:00:00Z" }),
      row({ id: "baru", tanggal_masuk: "2026-12-06T00:00:00Z" }),
    ]
    expect(ids(buildRekap(input))).toEqual(["baru", "b1", "b2", "lama"])
    expect(input[0].id).toBe("lama")
  })
})

describe("filterRekap", () => {
  const data = buildRekap([
    row({ id: "1", kategori: "HOT", tahap: "Negosiasi", package_id: "p1", sumber: "Meta Ads", nama: "Pak Budi (dummy)", no_telp: "6281211110001", tanggal_masuk: "2026-12-01T10:00:00Z" }),
    row({ id: "2", kategori: "COLD", tahap: "Baru", package_id: null, packages: null, sumber: null, nama: null, no_telp: "6281322220002", tanggal_masuk: "2026-12-03T10:00:00Z" }),
    row({ id: "3", kategori: "WARM", tahap: "Closing", package_id: "p2", packages: { nama: "Plus Dubai" }, sumber: "Referral", nama: "Bu Ani (dummy)", no_telp: "6281233330003", tanggal_masuk: "2026-12-05T10:00:00Z" }),
  ])
  it("filter kosong → semua", () => expect(filterRekap(data, EMPTY_FILTER)).toHaveLength(3))
  it("kategori, tahap, sumber", () => {
    expect(ids(filterRekap(data, f({ kategori: "HOT" })))).toEqual(["1"])
    expect(ids(filterRekap(data, f({ tahap: "Closing" })))).toEqual(["3"])
    expect(ids(filterRekap(data, f({ sumber: "Referral" })))).toEqual(["3"])
  })
  it("Closing/Batal tetap muncul tanpa filter tahap", () => {
    expect(ids(filterRekap(data, EMPTY_FILTER))).toContain("3")
  })
  it("paket: per id dan 'tanpa paket'", () => {
    expect(ids(filterRekap(data, f({ paket: "p2" })))).toEqual(["3"])
    expect(ids(filterRekap(data, f({ paket: NO_PACKAGE })))).toEqual(["2"])
  })
  it("pencarian nama (tanpa peduli huruf besar) dan nomor 08… / 62…", () => {
    expect(ids(filterRekap(data, f({ q: "BUDI" })))).toEqual(["1"])
    expect(ids(filterRekap(data, f({ q: "0813222" })))).toEqual(["2"])
    expect(ids(filterRekap(data, f({ q: "62812333" })))).toEqual(["3"])
    expect(filterRekap(data, f({ q: "zzz" }))).toEqual([])
  })
  it("tanggal: Dari inklusif, Sampai inklusif sepanjang hari WIB", () => {
    expect(ids(filterRekap(data, f({ dari: "2026-12-03" })))).toEqual(["3", "2"])
    expect(ids(filterRekap(data, f({ sampai: "2026-12-03" })))).toEqual(["2", "1"])
    expect(ids(filterRekap(data, f({ dari: "2026-12-03", sampai: "2026-12-03" })))).toEqual(["2"])
  })
  it("batas hari memakai WIB: 20.00 UTC masuk hari berikutnya", () => {
    const d = buildRekap([row({ id: "x", tanggal_masuk: "2026-12-02T20:00:00Z" })]) // 3 Des 03.00 WIB
    expect(filterRekap(d, f({ dari: "2026-12-03", sampai: "2026-12-03" }))).toHaveLength(1)
    expect(filterRekap(d, f({ sampai: "2026-12-02" }))).toHaveLength(0)
  })
  it("Dari > Sampai → kosong dan isRangeInvalid", () => {
    const bad = f({ dari: "2026-12-05", sampai: "2026-12-01" })
    expect(isRangeInvalid(bad)).toBe(true)
    expect(filterRekap(data, bad)).toEqual([])
    expect(isRangeInvalid(f({ dari: "2026-12-01", sampai: "2026-12-01" }))).toBe(false)
    expect(isRangeInvalid(f({ dari: "2026-12-01" }))).toBe(false)
  })
  it("tanggal tidak valid dianggap tanpa batas", () => {
    expect(filterRekap(data, f({ dari: "2026-02-30" }))).toHaveLength(3)
    expect(filterRekap(data, f({ dari: "abc" }))).toHaveLength(3)
  })
  it("filter digabung (AND)", () => {
    expect(ids(filterRekap(data, f({ kategori: "WARM", tahap: "Closing", sumber: "Referral" })))).toEqual(["3"])
    expect(filterRekap(data, f({ kategori: "HOT", tahap: "Closing" }))).toEqual([])
  })
  it("urutan hasil tetap terbaru di atas", () => {
    expect(ids(filterRekap(data, EMPTY_FILTER))).toEqual(["3", "2", "1"])
  })
})

describe("activeFilterCount", () => {
  it("0 saat kosong; Dari+Sampai dihitung satu; q spasi tidak dihitung", () => {
    expect(activeFilterCount(EMPTY_FILTER)).toBe(0)
    expect(activeFilterCount(f({ dari: "2026-12-01", sampai: "2026-12-02" }))).toBe(1)
    expect(activeFilterCount(f({ q: "  " }))).toBe(0)
    expect(activeFilterCount(f({ kategori: "HOT", tahap: "Baru", paket: NO_PACKAGE, sumber: "Referral", q: "x", dari: "2026-12-01" }))).toBe(6)
  })
})

describe("buildPackageOptions", () => {
  it("urut urutan lalu nama; paket nonaktif tetap ada; tidak mengubah masukan", () => {
    const input = [
      { id: "c", nama: "Plus Dubai", urutan: 2, aktif: true },
      { id: "b", nama: "Reguler", urutan: 1, aktif: false },
      { id: "a", nama: "Hemat / Promo", urutan: 1, aktif: true },
    ]
    expect(buildPackageOptions(input)).toEqual([
      { id: "a", nama: "Hemat / Promo" },
      { id: "b", nama: "Reguler" },
      { id: "c", nama: "Plus Dubai" },
    ])
    expect(input[0].id).toBe("c")
  })
})

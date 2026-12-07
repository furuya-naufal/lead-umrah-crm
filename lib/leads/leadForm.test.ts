import { describe, expect, it } from "vitest"

import { formToEdits, parsePax, toLeadForm, type LeadFormSource } from "./leadForm"

// Semua data DUMMY (aturan 5).
const source = (over: Partial<LeadFormSource> = {}): LeadFormSource => ({
  nama: "Bu Siti (dummy)",
  packageId: "p-dubai",
  jumlahPax: 2,
  daerah: null,
  sumber: "Meta Ads",
  prioritas: ["Harga"],
  requestKhusus: null,
  keterangan: null,
  ...over,
})

describe("toLeadForm", () => {
  it("null → string kosong; angka → teks", () => {
    expect(toLeadForm(source())).toEqual({
      nama: "Bu Siti (dummy)",
      package_id: "p-dubai",
      jumlah_pax: "2",
      daerah: "",
      sumber: "Meta Ads",
      prioritas: ["Harga"],
      request_khusus: "",
      keterangan: "",
    })
  })
})

describe("formToEdits — hanya kolom yang diubah agen", () => {
  const initial = toLeadForm(source())

  it("tidak ada perubahan → objek kosong (spasi di ujung bukan perubahan)", () => {
    expect(formToEdits(initial, { ...initial })).toEqual({})
    expect(formToEdits(initial, { ...initial, nama: "  Bu Siti (dummy) " })).toEqual({})
  })

  it("kolom yang diubah saja yang dikirim", () => {
    expect(formToEdits(initial, { ...initial, daerah: "Bekasi", jumlah_pax: "4" })).toEqual({ daerah: "Bekasi", jumlah_pax: 4 })
  })

  it("dikosongkan → null", () => {
    expect(formToEdits(initial, { ...initial, package_id: "", jumlah_pax: " ", sumber: "" })).toEqual({
      package_id: null,
      jumlah_pax: null,
      sumber: null,
    })
  })

  it("Prioritas: urutan klik berbeda bukan perubahan; tambah/hapus = perubahan", () => {
    const two = toLeadForm(source({ prioritas: ["Jadwal", "Harga"] }))
    expect(formToEdits(two, { ...two, prioritas: ["Harga", "Jadwal"] })).toEqual({})
    expect(formToEdits(two, { ...two, prioritas: ["Harga"] })).toEqual({ prioritas: ["Harga"] })
    expect(formToEdits(two, { ...two, prioritas: [] })).toEqual({ prioritas: [] })
  })
})

describe("parsePax", () => {
  it("kosong → null, angka → number, selain angka → NaN", () => {
    expect(parsePax("")).toBeNull()
    expect(parsePax(" 12 ")).toBe(12)
    expect(parsePax("2,5")).toBeNaN()
    expect(parsePax("-1")).toBeNaN()
  })
})

import { emptyNewLeadForm, formToCreateBody } from "./leadForm"

describe("formToCreateBody (9c)", () => {
  it("hanya nomor → body hanya no_telp", () => {
    expect(formToCreateBody({ ...emptyNewLeadForm(), no_telp: " 0812-0000-0001 " })).toEqual({ no_telp: "0812-0000-0001" })
  })
  it("kolom yang diisi ikut terkirim, yang kosong/spasi tidak", () => {
    const body = formToCreateBody({
      ...emptyNewLeadForm(),
      no_telp: "081200000002",
      nama: "Bu Rina",
      daerah: "   ",
      jumlah_pax: "4",
      package_id: "p1",
      sumber: "Referral",
      prioritas: ["Harga"],
    })
    expect(body).toEqual({
      no_telp: "081200000002",
      nama: "Bu Rina",
      jumlah_pax: 4,
      package_id: "p1",
      sumber: "Referral",
      prioritas: ["Harga"],
    })
  })
  it("pax bukan angka → NaN (form mencegah, server menolak)", () => {
    const body = formToCreateBody({ ...emptyNewLeadForm(), no_telp: "081200000003", jumlah_pax: "dua" })
    expect(Number.isNaN(body.jumlah_pax)).toBe(true)
  })
})

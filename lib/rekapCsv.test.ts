import { describe, expect, it } from "vitest"

import { buildRekap, type RekapLeadRow } from "./rekap"
import { buildCsv, csvDate, csvFilename, CSV_HEADERS, escapeCsv, neutralizeFormula, phoneCell, textCell } from "./rekapCsv"

// Semua data DUMMY (aturan 5).
const lead = (over: Partial<RekapLeadRow> = {}): RekapLeadRow => ({
  id: "a",
  nama: "Bu Siti (dummy)",
  no_telp: "6281200000001",
  tanggal_masuk: "2026-12-03T05:00:00Z",
  package_id: "p1",
  jumlah_pax: 2,
  daerah: "Bekasi",
  sumber: "Referral",
  kategori: "WARM",
  prioritas: ["Jadwal", "Harga"],
  keterangan: "Mau berangkat Maret",
  tahap: "Dihubungi",
  field_sources: {},
  packages: { nama: "Reguler" },
  ...over,
})

describe("neutralizeFormula", () => {
  it.each(["=1+1", "+62812", "-5", "@SUM(A1)", "\tx", "\rx"])("%j diberi awalan '", (v) => {
    expect(neutralizeFormula(v)).toBe(`'${v}`)
  })
  it("teks biasa tidak diubah", () => {
    expect(neutralizeFormula("Bu Siti")).toBe("Bu Siti")
    expect(neutralizeFormula("a=b")).toBe("a=b")
    expect(neutralizeFormula("")).toBe("")
  })
})

describe("escapeCsv", () => {
  it("bungkus kutip jika ada koma, kutip, atau baris baru", () => {
    expect(escapeCsv("a,b")).toBe('"a,b"')
    expect(escapeCsv('dia bilang "ya"')).toBe('"dia bilang ""ya"""')
    expect(escapeCsv("baris1\nbaris2")).toBe('"baris1\nbaris2"')
    expect(escapeCsv("baris1\r\nbaris2")).toBe('"baris1\r\nbaris2"')
  })
  it("teks biasa apa adanya", () => expect(escapeCsv("Bekasi")).toBe("Bekasi"))
})

describe("textCell", () => {
  it("null → kosong; angka → teks", () => {
    expect(textCell(null)).toBe("")
    expect(textCell(4)).toBe("4")
  })
  it("pengaman rumus lalu escape (urutan benar)", () => {
    expect(textCell('=HYPERLINK("http://x","klik")')).toBe('"\'=HYPERLINK(""http://x"",""klik"")"')
  })
})

describe("phoneCell", () => {
  it("dibungkus supaya jadi teks di Excel", () => expect(phoneCell("6281200000001")).toBe('="6281200000001"'))
  it("hanya digit yang lolos", () => {
    expect(phoneCell('62812"&B&"')).toBe('="62812"')
    expect(phoneCell("abc")).toBe("")
  })
})

describe("csvDate", () => {
  it("hari WIB, bukan UTC", () => {
    expect(csvDate("2026-12-03T05:00:00Z")).toBe("2026-12-03")
    expect(csvDate("2026-12-02T20:00:00Z")).toBe("2026-12-03")
  })
  it("tidak valid → kosong", () => expect(csvDate("bukan tanggal")).toBe(""))
})

describe("buildCsv", () => {
  it("diawali BOM UTF-8, header 11 kolom, baris diakhiri CRLF", () => {
    const csv = buildCsv(buildRekap([lead()]))
    expect(csv.startsWith("﻿")).toBe(true)
    expect(CSV_HEADERS).toHaveLength(11)
    const [header, row, tail] = csv.slice(1).split("\r\n")
    expect(header).toBe("No,Nama,No Telp,Tanggal Masuk,Jenis Paket,Jumlah Pax,Daerah,Sumber,Kategori,Prioritas,Keterangan")
    expect(row).toBe('1,Bu Siti (dummy),="6281200000001",2026-12-03,Reguler,2,Bekasi,Referral,WARM,"Jadwal, Harga",Mau berangkat Maret')
    expect(tail).toBe("")
  })
  it("No dihitung ulang dari 1 sesuai urutan baris yang diberikan", () => {
    const rows = buildRekap([lead({ id: "1", tanggal_masuk: "2026-12-01T00:00:00Z" }), lead({ id: "2", tanggal_masuk: "2026-12-05T00:00:00Z" })])
    const lines = buildCsv(rows).slice(1).split("\r\n")
    expect(lines[1].startsWith("1,")).toBe(true)
    expect(lines[2].startsWith("2,")).toBe(true)
    expect(lines[1]).toContain("2026-12-05") // terbaru di atas, mengikuti urutan layar
  })
  it("kolom kosong → sel kosong; jumlah kolom tetap 11", () => {
    const csv = buildCsv(buildRekap([lead({ nama: null, packages: null, package_id: null, jumlah_pax: null, daerah: null, sumber: null, prioritas: [], keterangan: null })]))
    const row = csv.slice(1).split("\r\n")[1]
    expect(row).toBe('1,,="6281200000001",2026-12-03,,,,,WARM,,')
    expect(row.split(",")).toHaveLength(11)
  })
  it("Nama/Keterangan berbahaya dinetralkan; Keterangan multi-baris tetap utuh dalam kutip", () => {
    const csv = buildCsv(buildRekap([lead({ nama: "=cmd|' /C calc'!A0", keterangan: "baris1\nbaris2, \"kutip\"" })]))
    expect(csv).toContain(",'=cmd|' /C calc'!A0,") // nama diawali ' (tanpa kutip: tidak ada koma/kutip ganda)
    expect(csv).toContain('"baris1\nbaris2, ""kutip"""')
  })
  it("tanpa baris → hanya header", () => {
    expect(buildCsv([]).slice(1)).toBe(CSV_HEADERS.join(",") + "\r\n")
  })
  it("huruf Indonesia/emoji lolos apa adanya", () => {
    expect(buildCsv(buildRekap([lead({ daerah: "Tanjung Priok ☪️" })]))).toContain("Tanjung Priok ☪️")
  })
})

describe("csvFilename", () => {
  it("memakai tanggal hari ini menurut WIB", () => {
    expect(csvFilename(new Date("2026-12-07T10:00:00Z"))).toBe("rekap-umrah-2026-12-07.csv")
    expect(csvFilename(new Date("2026-12-06T20:00:00Z"))).toBe("rekap-umrah-2026-12-07.csv") // sudah 7 Des di WIB
  })
})

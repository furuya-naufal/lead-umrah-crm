import { describe, expect, it } from "vitest"

import {
  buildActivitiesCsv,
  buildActivitiesJson,
  exportFilenameBase,
  formatSummary,
  formatWib,
  missingEnv,
  parseArgs,
  toExportRecord,
  type ActivityExportRow,
} from "./exportLog"

// Semua data FIKTIF (aturan 5).
const row = (over: Partial<ActivityExportRow> = {}): ActivityExportRow => ({
  id: "a1",
  lead_id: "l1",
  type: "stage_changed",
  payload: { from: "Baru", to: "Dihubungi", by: "agen" },
  created_at: "2026-12-07T08:30:15Z", // 15.30.15 WIB
  leads: { nama: "Bu Siti", no_telp: "6281200000001" },
  ...over,
})

describe("parseArgs", () => {
  it("tanpa argumen → semua mati", () => {
    expect(parseArgs([])).toEqual({ yes: false, exportOnly: false, help: false, unknown: [] })
  })
  it("--yes, --export-only, --help dikenali", () => {
    expect(parseArgs(["--yes", "--export-only"])).toMatchObject({ yes: true, exportOnly: true })
    expect(parseArgs(["--help"]).help).toBe(true)
    expect(parseArgs(["-h"]).help).toBe(true)
  })
  it("argumen asing dikumpulkan (skrip menolaknya)", () => {
    expect(parseArgs(["--yess", "x"]).unknown).toEqual(["--yess", "x"])
  })
})

describe("missingEnv", () => {
  const full = {
    NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "k",
    DEMO_EMAIL: "demo@umrahcrm.test",
    DEMO_PASSWORD: "rahasia",
  }
  it("lengkap → kosong", () => expect(missingEnv(full)).toEqual([]))
  it("kosong / spasi / tidak ada dianggap hilang", () => {
    expect(missingEnv({ ...full, DEMO_PASSWORD: "  ", DEMO_EMAIL: undefined })).toEqual(["DEMO_EMAIL", "DEMO_PASSWORD"])
  })
})

describe("formatWib & exportFilenameBase", () => {
  it("jam WIB (UTC+7) format YYYY-MM-DD HH:mm:ss", () => {
    expect(formatWib("2026-12-07T08:30:15Z")).toBe("2026-12-07 15:30:15")
  })
  it("lewat tengah malam WIB → tanggal berikutnya", () => {
    expect(formatWib("2026-12-07T18:00:00Z")).toBe("2026-12-08 01:00:00")
  })
  it("tanggal tidak valid → string kosong", () => expect(formatWib("bukan tanggal")).toBe(""))
  it("nama file berdasarkan waktu WIB", () => {
    expect(exportFilenameBase(new Date("2026-12-07T08:30:15Z"))).toBe("activities-20261207-153015")
  })
})

describe("toExportRecord", () => {
  it("meratakan lead hasil embedded select", () => {
    expect(toExportRecord(row())).toEqual({
      id: "a1",
      created_at: "2026-12-07T08:30:15Z",
      waktu_wib: "2026-12-07 15:30:15",
      lead_id: "l1",
      lead_nama: "Bu Siti",
      lead_no_telp: "6281200000001",
      type: "stage_changed",
      payload: { from: "Baru", to: "Dihubungi", by: "agen" },
    })
  })
  it("lead tidak ada (null) → nama & nomor null", () => {
    const r = toExportRecord(row({ leads: null }))
    expect(r.lead_nama).toBeNull()
    expect(r.lead_no_telp).toBeNull()
  })
})

describe("buildActivitiesJson", () => {
  it("memuat waktu ekspor, jumlah, dan seluruh baris", () => {
    const json = JSON.parse(buildActivitiesJson([toExportRecord(row())], new Date("2026-12-07T09:00:00Z")))
    expect(json.exported_at).toBe("2026-12-07T09:00:00.000Z")
    expect(json.count).toBe(1)
    expect(json.activities).toHaveLength(1)
    expect(json.activities[0].payload.to).toBe("Dihubungi")
  })
})

describe("buildActivitiesCsv", () => {
  const BOM = "﻿"
  it("BOM + header + CRLF; nomor telepon aman dari notasi ilmiah Excel", () => {
    const csv = buildActivitiesCsv([toExportRecord(row())])
    expect(csv.startsWith(BOM + "Waktu (WIB),Nama Lead,No Telp,Jenis,Detail\r\n")).toBe(true)
    expect(csv).toContain('="6281200000001"')
    expect(csv.endsWith("\r\n")).toBe(true)
  })
  it("detail = payload JSON, tanda kutip & koma di-escape (RFC 4180)", () => {
    const csv = buildActivitiesCsv([toExportRecord(row())])
    expect(csv).toContain('"{""from"":""Baru"",""to"":""Dihubungi"",""by"":""agen""}"')
  })
  it("nama berawalan rumus dinetralkan (CSV injection)", () => {
    const csv = buildActivitiesCsv([toExportRecord(row({ leads: { nama: "=HYPERLINK(\"x\")", no_telp: "6281200000002" } }))])
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
  })
  it("tanpa data → hanya header", () => {
    expect(buildActivitiesCsv([])).toBe("﻿Waktu (WIB),Nama Lead,No Telp,Jenis,Detail\r\n")
  })
})

describe("formatSummary", () => {
  it("hasil reset_demo_data() → baris ringkasan", () => {
    const lines = formatSummary({ leads: 25, messages: 76, follow_ups: 77, reset_at: "2026-12-07T09:00:00Z" })
    expect(lines).toEqual(["Lead: 25", "Pesan: 76", "Follow-up: 77"])
  })
  it("bentuk tak dikenali → pesan netral, tidak error", () => {
    expect(formatSummary(null)).toEqual(["(ringkasan hasil reset tidak dikenali)"])
    expect(formatSummary({ leads: "x" })).toEqual(["(ringkasan hasil reset tidak dikenali)"])
  })
})

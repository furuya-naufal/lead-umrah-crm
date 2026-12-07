import { describe, expect, it } from "vitest"

import { resolveDueAt } from "./pickDueAt"

// NOW = 6 Des 2026 14:00 WIB. Data DUMMY.
const NOW = new Date("2026-12-06T07:00:00Z")
const custom = { date: "2026-12-20", time: "10:30" }

describe("resolveDueAt", () => {
  it("besok pagi & 3 hari lagi = 09:00 WIB", () => {
    expect(resolveDueAt("besok", NOW, custom)).toBe("2026-12-07T02:00:00.000Z")
    expect(resolveDueAt("tiga", NOW, custom)).toBe("2026-12-09T02:00:00.000Z")
  })

  it("pilih tanggal = tanggal + jam WIB", () => {
    expect(resolveDueAt("custom", NOW, custom)).toBe("2026-12-20T03:30:00.000Z")
  })

  it("pilih tanggal belum lengkap / tidak valid → null", () => {
    expect(resolveDueAt("custom", NOW, { date: "", time: "10:30" })).toBeNull()
    expect(resolveDueAt("custom", NOW, { date: "2026-12-20", time: "" })).toBeNull()
    expect(resolveDueAt("custom", NOW, { date: "2026-02-31", time: "10:30" })).toBeNull()
  })

  it("pilihan cepat memakai jam pengaturan agen (profiles.followup_time)", () => {
    expect(resolveDueAt("besok", NOW, custom, "13:30")).toBe("2026-12-07T06:30:00.000Z")
    expect(resolveDueAt("tiga", NOW, custom, "07:15")).toBe("2026-12-09T00:15:00.000Z")
  })

  it("jam pengaturan tidak memengaruhi 'Pilih tanggal' (jam dari input)", () => {
    expect(resolveDueAt("custom", NOW, custom, "13:30")).toBe("2026-12-20T03:30:00.000Z")
  })
})

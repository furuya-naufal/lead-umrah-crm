import { afterEach, describe, expect, it, vi } from "vitest"

import { dayDiffFromNow, formatDayLabel, formatListTime, getMockNow } from "./format"

// Perbaikan Sesi 5a: Inbox & Chat memakai jam ASLI (default), layar mock memakai getMockNow().
describe("fungsi tanggal (zona Asia/Jakarta)", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const now = new Date("2026-12-06T03:00:00Z") // 6 Des 10.00 WIB

  it("dayDiffFromNow memakai hari kalender WIB", () => {
    expect(dayDiffFromNow("2026-12-06T16:59:00Z", now)).toBe(0) // 6 Des 23.59 WIB
    expect(dayDiffFromNow("2026-12-06T17:00:00Z", now)).toBe(1) // 7 Des 00.00 WIB
    expect(dayDiffFromNow("2026-12-05T16:59:00Z", now)).toBe(-1) // 5 Des 23.59 WIB
  })

  it("label Hari ini / Kemarin / jam", () => {
    expect(formatDayLabel("2026-12-06T01:00:00Z", now)).toBe("Hari ini")
    expect(formatDayLabel("2026-12-05T01:00:00Z", now)).toBe("Kemarin")
    expect(formatListTime("2026-12-06T01:05:00Z", now)).toBe("08.05")
    expect(formatListTime("2026-12-05T01:00:00Z", now)).toBe("Kemarin")
  })

  it("tanpa argumen now → jam asli (bukan jam palsu 12 Feb 2026)", () => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
    expect(formatDayLabel("2026-12-06T01:00:00Z")).toBe("Hari ini")
    expect(dayDiffFromNow(getMockNow().toISOString())).toBeLessThan(-200)
  })
})

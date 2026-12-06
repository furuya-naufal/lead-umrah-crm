import { describe, expect, it } from "vitest"

import {
  countDue,
  followUpBadgeUntil,
  followUpQueryUntil,
  groupFollowUps,
  groupOfFollowUp,
  jakartaDateString,
  jakartaDayStart,
  jakartaToIso,
  presetDueAt,
} from "./jakarta"

// Semua data DUMMY (aturan 5). NOW = 6 Des 2026 14:00 WIB (07:00 UTC).
const NOW = new Date("2026-12-06T07:00:00Z")
const fu = (id: string, due_at: string, status = "pending") => ({ id, due_at, status })

describe("jakartaDayStart", () => {
  it("awal hari WIB = 17:00 UTC hari sebelumnya", () => {
    expect(jakartaDayStart(NOW).toISOString()).toBe("2026-12-05T17:00:00.000Z")
    expect(jakartaDayStart(NOW, 1).toISOString()).toBe("2026-12-06T17:00:00.000Z")
    expect(jakartaDayStart(NOW, 2).toISOString()).toBe("2026-12-07T17:00:00.000Z")
  })

  it("jam 01:00 WIB (masih tanggal UTC kemarin) tetap hari WIB yang baru", () => {
    const lateUtc = new Date("2026-12-06T18:00:00Z") // 7 Des 01:00 WIB
    expect(jakartaDayStart(lateUtc).toISOString()).toBe("2026-12-06T17:00:00.000Z")
  })

  it("tepat tengah malam WIB sudah hari baru", () => {
    expect(jakartaDayStart(new Date("2026-12-06T17:00:00Z")).toISOString()).toBe("2026-12-06T17:00:00.000Z")
    expect(jakartaDayStart(new Date("2026-12-06T16:59:59Z")).toISOString()).toBe("2026-12-05T17:00:00.000Z")
  })

  it("batas query & badge", () => {
    expect(followUpQueryUntil(NOW).toISOString()).toBe("2026-12-07T17:00:00.000Z")
    expect(followUpBadgeUntil(NOW).toISOString()).toBe("2026-12-06T17:00:00.000Z")
  })
})

describe("groupOfFollowUp", () => {
  it("terlambat = hari sebelum hari ini", () => {
    expect(groupOfFollowUp("2026-12-05T16:59:59Z", NOW)).toBe("terlambat") // 5 Des 23:59 WIB
    expect(groupOfFollowUp("2026-12-01T02:00:00Z", NOW)).toBe("terlambat")
  })

  it("hari ini sepanjang tanggal WIB, termasuk jam yang sudah lewat", () => {
    expect(groupOfFollowUp("2026-12-05T17:00:00Z", NOW)).toBe("hari-ini") // 00:00 WIB
    expect(groupOfFollowUp("2026-12-06T02:00:00Z", NOW)).toBe("hari-ini") // 09:00 WIB (sudah lewat)
    expect(groupOfFollowUp("2026-12-06T16:59:59Z", NOW)).toBe("hari-ini") // 23:59 WIB
  })

  it("besok, lalu null untuk lusa dan seterusnya", () => {
    expect(groupOfFollowUp("2026-12-06T17:00:00Z", NOW)).toBe("besok") // 7 Des 00:00 WIB
    expect(groupOfFollowUp("2026-12-07T16:59:59Z", NOW)).toBe("besok")
    expect(groupOfFollowUp("2026-12-07T17:00:00Z", NOW)).toBeNull() // 8 Des 00:00 WIB
  })

  it("tanggal tidak valid → null", () => {
    expect(groupOfFollowUp("bukan-tanggal", NOW)).toBeNull()
  })
})

describe("groupFollowUps & countDue", () => {
  const items = [
    fu("c", "2026-12-06T03:00:00Z"), // hari ini 10:00
    fu("a", "2026-12-03T02:00:00Z"), // terlambat
    fu("b", "2026-12-06T02:00:00Z"), // hari ini 09:00
    fu("d", "2026-12-07T02:00:00Z"), // besok
    fu("e", "2026-12-20T02:00:00Z"), // jauh → tidak ikut
    fu("f", "2026-12-06T02:00:00Z", "done"), // bukan pending → tidak ikut
    fu("g", "2026-12-04T02:00:00Z", "cancelled"),
    fu("h", "2026-12-02T02:00:00Z"), // terlambat, lebih lama
  ]
  const grouped = groupFollowUps(items, NOW)

  it("memisah dan mengurutkan dari yang paling awal", () => {
    expect(grouped.terlambat.map((x) => x.id)).toEqual(["h", "a"])
    expect(grouped["hari-ini"].map((x) => x.id)).toEqual(["b", "c"])
    expect(grouped.besok.map((x) => x.id)).toEqual(["d"])
  })

  it("jam sama → urut id (stabil)", () => {
    const g = groupFollowUps([fu("z", "2026-12-06T02:00:00Z"), fu("m", "2026-12-06T02:00:00Z")], NOW)
    expect(g["hari-ini"].map((x) => x.id)).toEqual(["m", "z"])
  })

  it("badge = Terlambat + Hari Ini saja (tanpa Besok)", () => {
    expect(countDue(grouped)).toBe(4)
  })

  it("daftar kosong", () => {
    const g = groupFollowUps([], NOW)
    expect(g).toEqual({ terlambat: [], "hari-ini": [], besok: [] })
    expect(countDue(g)).toBe(0)
  })
})

describe("jakartaToIso", () => {
  it("WIB → UTC", () => {
    expect(jakartaToIso("2026-12-07", "09:00")).toBe("2026-12-07T02:00:00.000Z")
    expect(jakartaToIso("2026-12-07", "00:30")).toBe("2026-12-06T17:30:00.000Z")
  })

  it("menolak tanggal/jam tidak valid", () => {
    expect(jakartaToIso("2026-02-30", "09:00")).toBeNull()
    expect(jakartaToIso("2026-13-01", "09:00")).toBeNull()
    expect(jakartaToIso("2026-12-07", "24:00")).toBeNull()
    expect(jakartaToIso("2026-12-07", "9:00")).toBeNull()
    expect(jakartaToIso("", "09:00")).toBeNull()
  })
})

describe("presetDueAt & jakartaDateString", () => {
  it("besok pagi = besok 09:00 WIB", () => {
    expect(presetDueAt(NOW, 1)).toBe("2026-12-07T02:00:00.000Z")
    expect(presetDueAt(NOW, 3)).toBe("2026-12-09T02:00:00.000Z")
  })

  it("tengah malam WIB: 'besok' dihitung dari tanggal WIB, bukan UTC", () => {
    const lateUtc = new Date("2026-12-06T18:00:00Z") // 7 Des 01:00 WIB
    expect(presetDueAt(lateUtc, 1)).toBe("2026-12-08T02:00:00.000Z") // 8 Des 09:00 WIB
    expect(jakartaDateString(lateUtc)).toBe("2026-12-07")
  })

  it("jakartaDateString", () => {
    expect(jakartaDateString(NOW)).toBe("2026-12-06")
    expect(jakartaDateString(NOW, 7)).toBe("2026-12-13")
  })
})

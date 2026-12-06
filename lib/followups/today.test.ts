import { describe, expect, it } from "vitest"

import { buildToday, DEFAULT_NOTE, followUpLabel, toTodayItem, type TodayRow } from "./today"

// Semua data DUMMY (aturan 5). NOW = 6 Des 2026 14:00 WIB.
const NOW = new Date("2026-12-06T07:00:00Z")

const row = (over: Partial<TodayRow> = {}): TodayRow => ({
  id: "f1",
  lead_id: "l1",
  due_at: "2026-12-06T02:00:00+00:00",
  kind: "auto",
  sequence_day: 3,
  note: null,
  status: "pending",
  lead: { id: "l1", nama: "Ibu Siti", no_telp: "6281200000001", kategori: "WARM", tahap: "Dihubungi", packages: { nama: "Reguler" } },
  ...over,
})

describe("followUpLabel", () => {
  it("auto = Hari ke-N, manual = Manual", () => {
    expect(followUpLabel("auto", 5)).toBe("Hari ke-5")
    expect(followUpLabel("manual", null)).toBe("Manual")
    expect(followUpLabel("auto", null)).toBe("Otomatis")
  })
})

describe("toTodayItem", () => {
  it("memetakan baris + data lead + paket", () => {
    expect(toTodayItem(row())).toMatchObject({
      id: "f1", leadId: "l1", label: "Hari ke-3", nama: "Ibu Siti", kategori: "WARM", tahap: "Dihubungi", paket: "Reguler", note: DEFAULT_NOTE,
    })
  })

  it("catatan agen dipakai (dirapikan); kosong/spasi → teks bawaan", () => {
    expect(toTodayItem(row({ note: "  Kirim brosur Turki " }))?.note).toBe("Kirim brosur Turki")
    expect(toTodayItem(row({ note: "   " }))?.note).toBe(DEFAULT_NOTE)
  })

  it("lead tanpa paket/nama tetap terbentuk", () => {
    const item = toTodayItem(row({ lead: { id: "l1", nama: null, no_telp: "6281200000002", kategori: "COLD", tahap: "Baru", packages: null } }))
    expect(item).toMatchObject({ nama: null, noTelp: "6281200000002", paket: null })
  })

  it("lead tidak terbaca → dilewati", () => {
    expect(toTodayItem(row({ lead: null }))).toBeNull()
  })
})

describe("buildToday", () => {
  it("mengelompokkan & mengurutkan; baris tanpa lead tidak ikut", () => {
    const g = buildToday(
      [
        row({ id: "b", due_at: "2026-12-06T03:00:00Z" }),
        row({ id: "a", due_at: "2026-12-04T02:00:00Z" }),
        row({ id: "c", due_at: "2026-12-07T02:00:00Z", kind: "manual", sequence_day: null }),
        row({ id: "x", lead: null }),
        row({ id: "d", due_at: "2026-12-06T02:00:00Z" }),
      ],
      NOW,
    )
    expect(g.terlambat.map((i) => i.id)).toEqual(["a"])
    expect(g["hari-ini"].map((i) => i.id)).toEqual(["d", "b"])
    expect(g.besok.map((i) => i.id)).toEqual(["c"])
    expect(g.besok[0].label).toBe("Manual")
  })
})

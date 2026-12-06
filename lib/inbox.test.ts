import { describe, expect, it } from "vitest"

import { buildSimulatedPayload, parseInboundPayload } from "@/lib/waba/payload"
import {
  buildInboxItems,
  countByFilter,
  countSaranHot,
  matchesFilter,
  messageKind,
  messagePreview,
  toInboxItem,
  type InboxLeadRow,
  type InboxMessageRow,
} from "./inbox"

// Semua data DUMMY (aturan 5).
const row = (over: Partial<InboxLeadRow> = {}): InboxLeadRow => ({
  id: "lead-1",
  nama: "Bu Siti (dummy)",
  no_telp: "6281200000001",
  kategori: "COLD",
  kategori_saran: null,
  kategori_saran_dismissed: false,
  tahap: "Baru",
  unread_count: 0,
  last_message_at: "2026-12-06T02:00:00.000Z",
  created_at: "2026-12-01T00:00:00.000Z",
  messages: [],
  ...over,
})

/** raw persis seperti yang disimpan processInbound (dari payload simulasi). */
function rawOf(tipe: "text" | "audio" | "image", teks?: string): unknown {
  const parsed = parseInboundPayload(
    buildSimulatedPayload({
      phoneNumberId: "p", displayPhone: "", wabaId: "w", from: "6281200000001",
      tipe, teks, waMessageId: "wamid.X", sentAt: new Date("2026-12-06T02:00:00Z"),
    }),
  )
  if (!parsed.ok) throw new Error("payload tidak valid")
  return parsed.messages[0].raw
}

const msg = (over: Partial<InboxMessageRow> = {}): InboxMessageRow => ({
  direction: "in",
  body: "Assalamualaikum",
  raw: null,
  created_at: "2026-12-06T02:00:00.000Z",
  ...over,
})

describe("messageKind & messagePreview", () => {
  it("teks dari payload Meta → isi teks", () => {
    expect(messageKind(rawOf("text", "halo"))).toBe("text")
    expect(messagePreview({ body: "  halo  ", raw: rawOf("text", "halo") })).toBe("halo")
  })

  it("pesan keluar (raw null) dianggap teks", () => {
    expect(messagePreview({ body: "Waalaikumsalam", raw: null })).toBe("Waalaikumsalam")
  })

  it("voice note → label pesan suara", () => {
    expect(messagePreview({ body: null, raw: rawOf("audio") })).toBe("🎤 Pesan suara")
  })

  it("gambar → [Gambar] (+ caption bila ada)", () => {
    expect(messagePreview({ body: null, raw: rawOf("image") })).toBe("[Gambar]")
    expect(messagePreview({ body: "brosur", raw: rawOf("image", "brosur") })).toBe("[Gambar] brosur")
  })

  it("lokasi / stiker / tipe lain → label", () => {
    expect(messagePreview({ body: null, raw: { messages: [{ type: "location" }] } })).toBe("[Lokasi]")
    expect(messagePreview({ body: null, raw: { messages: [{ type: "sticker" }] } })).toBe("[Stiker]")
    expect(messagePreview({ body: null, raw: { messages: [{ type: "reaction" }] } })).toBe("[Pesan]")
  })
})

describe("toInboxItem", () => {
  it("memetakan kolom + pesan terakhir", () => {
    const item = toInboxItem(row({ unread_count: 2, messages: [msg({ body: "paket turkey brp?" })] }))
    expect(item).toEqual({
      id: "lead-1",
      nama: "Bu Siti (dummy)",
      noTelp: "6281200000001",
      kategori: "COLD",
      saranHot: false,
      tahap: "Baru",
      unreadCount: 2,
      lastMessage: "paket turkey brp?",
      lastMessageAt: "2026-12-06T02:00:00.000Z",
      lastMessageDirection: "in",
    })
  })

  it("lead tanpa pesan → cuplikan kosong, arah null, waktu jatuh ke created_at", () => {
    const item = toInboxItem(row({ last_message_at: null }))
    expect(item).toMatchObject({ lastMessage: "", lastMessageDirection: null, lastMessageAt: "2026-12-01T00:00:00.000Z" })
  })

  it("ATURAN 2: saran HOT tampil sebagai badge, kategori tetap WARM", () => {
    const item = toInboxItem(row({ kategori: "WARM", kategori_saran: "HOT" }))
    expect(item.kategori).toBe("WARM")
    expect(item.saranHot).toBe(true)
  })

  it("lead yang sudah HOT tidak menampilkan saran HOT lagi", () => {
    expect(toInboxItem(row({ kategori: "HOT", kategori_saran: "HOT" })).saranHot).toBe(false)
  })

  it("saran yang sudah diabaikan agen tidak ditampilkan (sama dengan banner Chat)", () => {
    expect(toInboxItem(row({ kategori: "WARM", kategori_saran: "HOT", kategori_saran_dismissed: true })).saranHot).toBe(false)
  })

  it("countSaranHot: ringkasan 'X lead bisa masuk HOT'", () => {
    const items = buildInboxItems([
      row({ id: "a", kategori: "WARM", kategori_saran: "HOT" }),
      row({ id: "b", kategori: "WARM", kategori_saran: "HOT", kategori_saran_dismissed: true }),
      row({ id: "c", kategori: "HOT", kategori_saran: "HOT" }),
      row({ id: "d", kategori: "COLD" }),
    ])
    expect(countSaranHot(items)).toBe(1)
    expect(countSaranHot([])).toBe(0)
  })
})

describe("buildInboxItems, filter, hitungan", () => {
  const items = buildInboxItems([
    row({ id: "a", kategori: "COLD", last_message_at: "2026-12-06T01:00:00.000Z", messages: [msg({ direction: "in" })] }),
    row({ id: "b", kategori: "WARM", last_message_at: "2026-12-06T03:00:00.000Z", messages: [msg({ direction: "out" })] }),
    row({ id: "c", kategori: "HOT", last_message_at: "2026-12-05T09:00:00.000Z", messages: [msg({ direction: "in" })] }),
    row({ id: "d", kategori: "COLD", last_message_at: null, created_at: "2026-12-06T00:00:00.000Z" }),
  ])

  it("urut dari pesan terbaru", () => {
    expect(items.map((i) => i.id)).toEqual(["b", "a", "d", "c"])
  })

  it("filter Belum dibalas = pesan terakhir dari calon jamaah", () => {
    expect(items.filter((i) => matchesFilter(i, "Belum dibalas")).map((i) => i.id)).toEqual(["a", "c"])
  })

  it("hitungan per filter", () => {
    expect(countByFilter(items)).toEqual({ Semua: 4, HOT: 1, WARM: 1, COLD: 2, "Belum dibalas": 2 })
  })
})

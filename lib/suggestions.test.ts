import { describe, expect, it } from "vitest"

import { buildSimulatedPayload, parseInboundPayload } from "@/lib/waba/payload"
import { buildSuggestions, suggestionInput, type LastMessageRow, type SuggestionTemplateRow } from "./suggestions"

// Template & pesan contoh buatan sendiri, DUMMY (BUKAN dari eval/smart-reply).
const tpl = (id: string, keywords: string[], over: Partial<SuggestionTemplateRow> = {}): SuggestionTemplateRow => ({
  id,
  judul: `Judul ${id}`,
  jawaban: `Jawaban ${id} untuk {nama}`,
  keywords,
  aktif: true,
  usage_count: 0,
  ...over,
})

const KOTA = tpl("kota", ["berangkat dari", "dari kota"])
const HARGA = tpl("harga", ["harga", "brp", "biaya"])
const JADWAL = tpl("jadwal", ["jadwal", "berangkat"])
const VISA = tpl("visa", ["visa"])
const ALL = [KOTA, HARGA, JADWAL, VISA]

const msg = (over: Partial<LastMessageRow> = {}): LastMessageRow => ({
  id: "m-last",
  direction: "in",
  body: "Brp harga paketnya kak?",
  raw: null,
  ...over,
})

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

describe("suggestionInput — kapan saran boleh dihitung", () => {
  it("pesan masuk teks → input", () => {
    expect(suggestionInput(msg({ raw: rawOf("text", "Brp harga paketnya kak?") }))).toEqual({
      messageId: "m-last",
      text: "Brp harga paketnya kak?",
    })
  })
  it("belum ada pesan → null", () => {
    expect(suggestionInput(null)).toBeNull()
  })
  it("pesan terakhir dari agen (sudah dibalas) → null", () => {
    expect(suggestionInput(msg({ direction: "out" }))).toBeNull()
  })
  it("VN / gambar (walau ada caption) → null", () => {
    expect(suggestionInput(msg({ body: null, raw: rawOf("audio") }))).toBeNull()
    expect(suggestionInput(msg({ body: "harga brp", raw: rawOf("image", "harga brp") }))).toBeNull()
  })
  it("teks kosong / spasi → null", () => {
    expect(suggestionInput(msg({ body: "   " }))).toBeNull()
    expect(suggestionInput(msg({ body: null }))).toBeNull()
  })
})

describe("buildSuggestions", () => {
  it("memakai V2 (suffix stripping): 'paketnya' / 'berangkatnya' tetap cocok", () => {
    const res = buildSuggestions(msg({ body: "kapan berangkatnya kak" }), ALL)
    expect(res.messageId).toBe("m-last")
    expect(res.suggestions.map((s) => s.templateId)).toEqual(["jadwal"])
    expect(res.suggestions[0].matchedKeywords).toEqual(["berangkat"])
  })

  it("membawa judul, jawaban mentah, keyword cocok, skor", () => {
    const [s] = buildSuggestions(msg(), ALL).suggestions
    expect(s).toEqual({
      templateId: "harga",
      judul: "Judul harga",
      jawaban: "Jawaban harga untuk {nama}",
      matchedKeywords: ["harga", "brp"],
      score: 2,
    })
  })

  it("maksimal 3 saran, urut skor", () => {
    const many = ["a", "b", "c", "d"].map((id, i) => tpl(id, ["umroh", ...(i === 3 ? ["paket"] : [])]))
    const res = buildSuggestions(msg({ body: "paket umroh" }), many)
    expect(res.suggestions).toHaveLength(3)
    expect(res.suggestions[0].templateId).toBe("d")
  })

  it("template nonaktif tidak disarankan", () => {
    const res = buildSuggestions(msg(), [tpl("harga", ["harga"], { aktif: false })])
    expect(res.suggestions).toEqual([])
  })

  it("tidak memenuhi syarat → messageId null + kosong", () => {
    expect(buildSuggestions(msg({ direction: "out" }), ALL)).toEqual({ messageId: null, suggestions: [] })
  })

  it("syarat terpenuhi tapi tidak ada keyword cocok → messageId tetap terisi, saran kosong", () => {
    expect(buildSuggestions(msg({ body: "assalamualaikum" }), ALL)).toEqual({ messageId: "m-last", suggestions: [] })
  })
})

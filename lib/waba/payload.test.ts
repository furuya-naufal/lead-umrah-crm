import { describe, expect, it } from "vitest"

import {
  buildSimulatedPayload,
  buildSimulatedStatusPayload,
  normalizePhone,
  parseInboundPayload,
  type SimulatedMessageInput,
} from "./payload"

const sim = (over: Partial<SimulatedMessageInput> = {}): SimulatedMessageInput => ({
  phoneNumberId: "SANDBOX-PNID",
  displayPhone: "6281100000000",
  wabaId: "SANDBOX-WABA",
  from: "6281234567890",
  nama: "Bu Siti (dummy)",
  tipe: "text",
  teks: "Assalamualaikum, paket turkey 4 org brp?",
  waMessageId: "wamid.SIM_1",
  sentAt: new Date("2026-12-06T02:00:00Z"),
  ...over,
})

describe("normalizePhone", () => {
  it.each([
    ["081234567890", "6281234567890"],
    ["+62 812-3456-7890", "6281234567890"],
    ["6281234567890", "6281234567890"],
    ["81234567890", "6281234567890"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected)
  })

  it.each(["", "abc", "12345", "0812", "+1 555 123 4567"])("nomor tidak valid '%s' → null", (input) => {
    expect(normalizePhone(input)).toBeNull()
  })
})

describe("buildSimulatedPayload — format Meta (aturan 4)", () => {
  it("bentuk payload teks sama dengan contoh resmi Meta", () => {
    expect(buildSimulatedPayload(sim())).toEqual({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "SANDBOX-WABA",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { display_phone_number: "6281100000000", phone_number_id: "SANDBOX-PNID" },
                contacts: [{ profile: { name: "Bu Siti (dummy)" }, wa_id: "6281234567890" }],
                messages: [
                  {
                    from: "6281234567890",
                    id: "wamid.SIM_1",
                    timestamp: "1796522400",
                    type: "text",
                    text: { body: "Assalamualaikum, paket turkey 4 org brp?" },
                  },
                ],
              },
            },
          ],
        },
      ],
    })
  })

  it("voice note → type audio + voice: true", () => {
    const p = buildSimulatedPayload(sim({ tipe: "audio" })) as any
    const msg = p.entry[0].changes[0].value.messages[0]
    expect(msg.type).toBe("audio")
    expect(msg.audio).toMatchObject({ voice: true, mime_type: "audio/ogg; codecs=opus" })
    expect(msg.text).toBeUndefined()
  })

  it("gambar → type image, teks jadi caption", () => {
    const p = buildSimulatedPayload(sim({ tipe: "image", teks: "brosur ini" })) as any
    expect(p.entry[0].changes[0].value.messages[0].image.caption).toBe("brosur ini")
  })
})

describe("parseInboundPayload", () => {
  it("payload simulasi bisa dibaca kembali utuh (round-trip)", () => {
    const r = parseInboundPayload(buildSimulatedPayload(sim()))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.messages).toHaveLength(1)
    expect(r.messages[0]).toMatchObject({
      phoneNumberId: "SANDBOX-PNID",
      from: "6281234567890",
      profileName: "Bu Siti (dummy)",
      waMessageId: "wamid.SIM_1",
      sentAt: "2026-12-06T02:00:00.000Z",
      kind: "text",
      body: "Assalamualaikum, paket turkey 4 org brp?",
    })
    expect(r.messages[0].raw.messages).toHaveLength(1)
    expect(r.statuses).toEqual([])
  })

  it("voice note → kind audio, body null", () => {
    const r = parseInboundPayload(buildSimulatedPayload(sim({ tipe: "audio" })))
    expect(r.ok && r.messages[0]).toMatchObject({ kind: "audio", body: null })
  })

  it("gambar tanpa caption → kind image, body null", () => {
    const r = parseInboundPayload(buildSimulatedPayload(sim({ tipe: "image", teks: "" })))
    expect(r.ok && r.messages[0]).toMatchObject({ kind: "image", body: null })
  })

  it("tanpa nama profil → profileName null", () => {
    const r = parseInboundPayload(buildSimulatedPayload(sim({ nama: null })))
    expect(r.ok && r.messages[0].profileName).toBeNull()
  })

  it("tipe lain (mis. sticker) → kind other", () => {
    const p = buildSimulatedPayload(sim()) as any
    p.entry[0].changes[0].value.messages[0] = { from: "6281234567890", id: "wamid.X", timestamp: "1796522400", type: "sticker", sticker: { id: "s" } }
    const r = parseInboundPayload(p)
    expect(r.ok && r.messages[0]).toMatchObject({ kind: "other", body: null })
  })

  it("statuses[] dibaca (untuk centang terkirim/dibaca)", () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [{
        id: "W",
        changes: [{
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            metadata: { phone_number_id: "P" },
            statuses: [{ id: "wamid.OUT", status: "read", timestamp: "1796522400", recipient_id: "6281234567890" }],
          },
        }],
      }],
    }
    const r = parseInboundPayload(payload)
    expect(r.ok && r.statuses).toEqual([
      { phoneNumberId: "P", waMessageId: "wamid.OUT", status: "read", at: "2026-12-06T02:00:00.000Z" },
    ])
    expect(r.ok && r.messages).toEqual([])
  })

  it("bukan payload WhatsApp → ok: false", () => {
    expect(parseInboundPayload({ hello: "world" }).ok).toBe(false)
    expect(parseInboundPayload(null).ok).toBe(false)
  })

  it("pesan rusak / nomor tidak valid dilewati, pesan lain tetap diproses", () => {
    const p = buildSimulatedPayload(sim()) as any
    p.entry[0].changes[0].value.messages.push({ from: "abc", id: "wamid.BAD", timestamp: "1", type: "text", text: { body: "x" } })
    p.entry[0].changes[0].value.messages.push({ id: "tanpa-from" })
    const r = parseInboundPayload(p)
    expect(r.ok && r.messages.map((m) => m.waMessageId)).toEqual(["wamid.SIM_1"])
  })
})

describe("buildSimulatedStatusPayload — format Meta statuses[] (Sesi 10b)", () => {
  const input = {
    phoneNumberId: "SANDBOX-PNID",
    displayPhone: "6281100000000",
    wabaId: "SANDBOX-WABA",
    recipient: "6281234567890",
    waMessageId: "wamid.SIM_OUT_1",
    status: "delivered" as const,
    at: new Date("2026-12-06T02:00:05.900Z"),
  }

  it("bentuk payload sama dengan webhook Meta (tanpa messages/contacts)", () => {
    expect(buildSimulatedStatusPayload(input)).toEqual({
      object: "whatsapp_business_account",
      entry: [{
        id: "SANDBOX-WABA",
        changes: [{
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            metadata: { display_phone_number: "6281100000000", phone_number_id: "SANDBOX-PNID" },
            statuses: [{ id: "wamid.SIM_OUT_1", status: "delivered", timestamp: "1796522405", recipient_id: "6281234567890" }],
          },
        }],
      }],
    })
  })

  it.each(["delivered", "read"] as const)("dibaca parseInboundPayload yang sama → status %s", (status) => {
    const r = parseInboundPayload(buildSimulatedStatusPayload({ ...input, status }))
    expect(r).toEqual({
      ok: true,
      messages: [],
      statuses: [{ phoneNumberId: "SANDBOX-PNID", waMessageId: "wamid.SIM_OUT_1", status, at: "2026-12-06T02:00:05.000Z" }],
    })
  })
})

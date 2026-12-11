// Payload webhook WhatsApp Cloud API (Meta) — bentuk data, pembuat payload simulasi, dan parser.
// Fungsi murni (tanpa DB). ATURAN 4: simulator membuat payload dengan format Meta yang PERSIS SAMA,
// lalu payload itu lewat parser + processInbound() yang sama dengan webhook asli.
// Referensi format: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/payload-examples

import { z } from "zod"

// --- Nomor HP -----------------------------------------------------------------

/**
 * Rapikan nomor HP Indonesia ke format 62xxx (format kolom leads.no_telp).
 * "0812-3456-7890" / "+62 812 3456 7890" / "812..." → "6281234567890".
 * Bukan nomor yang masuk akal → null.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "")
  if (digits.startsWith("0")) digits = "62" + digits.slice(1)
  else if (digits.startsWith("8")) digits = "62" + digits
  return /^62\d{8,13}$/.test(digits) ? digits : null
}

// --- Bentuk payload Meta (hanya bagian yang dipakai) --------------------------

const textMessage = z.object({ type: z.literal("text"), text: z.object({ body: z.string() }) })
const audioMessage = z.object({
  type: z.literal("audio"),
  audio: z.object({ id: z.string(), mime_type: z.string().optional(), voice: z.boolean().optional() }),
})
const imageMessage = z.object({
  type: z.literal("image"),
  image: z.object({ id: z.string(), mime_type: z.string().optional(), caption: z.string().optional() }),
})

const baseMessage = z.object({
  from: z.string(),
  id: z.string().min(1),
  timestamp: z.string().regex(/^\d+$/), // detik Unix, berupa string (format Meta)
  type: z.string(),
})

const statusSchema = z.object({
  id: z.string(),
  status: z.enum(["sent", "delivered", "read", "failed"]),
  timestamp: z.string().regex(/^\d+$/),
  recipient_id: z.string().optional(),
})

const valueSchema = z.object({
  messaging_product: z.literal("whatsapp"),
  metadata: z.object({ display_phone_number: z.string().optional(), phone_number_id: z.string().min(1) }),
  contacts: z.array(z.object({ profile: z.object({ name: z.string() }).optional(), wa_id: z.string() })).optional(),
  messages: z.array(z.unknown()).optional(),
  statuses: z.array(statusSchema).optional(),
})

const payloadSchema = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(
    z.object({
      id: z.string(),
      changes: z.array(z.object({ field: z.string(), value: z.unknown() })),
    }),
  ),
})

/** Payload webhook Meta (disimpan apa adanya). */
export type MetaWebhookPayload = z.infer<typeof payloadSchema>

// --- Hasil parsing ------------------------------------------------------------

export type InboundKind = "text" | "audio" | "image" | "other"

export type InboundMessage = {
  phoneNumberId: string
  /** Nomor pengirim, sudah dirapikan ke 62xxx. */
  from: string
  /** Nama profil WhatsApp pengirim (bisa tidak ada). */
  profileName: string | null
  waMessageId: string
  /** Waktu pesan (ISO 8601). */
  sentAt: string
  kind: InboundKind
  /** Isi teks: body untuk text, caption untuk gambar, null untuk lainnya. */
  body: string | null
  /** Potongan `value` Meta untuk SATU pesan ini (metadata + contacts + messages[0]) → kolom messages.raw. */
  raw: { messaging_product: "whatsapp"; metadata: unknown; contacts?: unknown; messages: [unknown] }
}

export type InboundStatus = {
  phoneNumberId: string
  waMessageId: string
  status: "sent" | "delivered" | "read" | "failed"
  at: string
}

export type ParseResult =
  | { ok: true; messages: InboundMessage[]; statuses: InboundStatus[] }
  | { ok: false; error: string }

const unixToIso = (ts: string) => new Date(Number(ts) * 1000).toISOString()

/**
 * Ambil pesan masuk & status dari payload webhook Meta.
 * Pesan yang bentuknya rusak / nomornya tidak valid dilewati (bukan menggagalkan seluruh payload).
 */
export function parseInboundPayload(payload: unknown): ParseResult {
  const parsed = payloadSchema.safeParse(payload)
  if (!parsed.success) return { ok: false, error: "Bukan payload webhook WhatsApp yang valid" }

  const messages: InboundMessage[] = []
  const statuses: InboundStatus[] = []

  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      if (change.field !== "messages") continue
      const value = valueSchema.safeParse(change.value)
      if (!value.success) continue
      const { metadata, contacts, statuses: rawStatuses } = value.data
      const phoneNumberId = metadata.phone_number_id

      for (const rawMsg of value.data.messages ?? []) {
        const base = baseMessage.safeParse(rawMsg)
        if (!base.success) continue
        const from = normalizePhone(base.data.from)
        if (!from) continue

        const contact = contacts?.find((c) => normalizePhone(c.wa_id) === from)
        const profileName = contact?.profile?.name.trim() || null

        let kind: InboundKind = "other"
        let body: string | null = null
        const text = textMessage.safeParse(rawMsg)
        const audio = audioMessage.safeParse(rawMsg)
        const image = imageMessage.safeParse(rawMsg)
        if (text.success) {
          kind = "text"
          body = text.data.text.body
        } else if (audio.success) {
          kind = "audio"
        } else if (image.success) {
          kind = "image"
          body = image.data.image.caption ?? null
        }

        messages.push({
          phoneNumberId,
          from,
          profileName,
          waMessageId: base.data.id,
          sentAt: unixToIso(base.data.timestamp),
          kind,
          body,
          raw: {
            messaging_product: "whatsapp",
            metadata: (change.value as { metadata: unknown }).metadata,
            ...(contact ? { contacts: [contact] } : {}),
            messages: [rawMsg],
          },
        })
      }

      for (const s of rawStatuses ?? []) {
        statuses.push({ phoneNumberId, waMessageId: s.id, status: s.status, at: unixToIso(s.timestamp) })
      }
    }
  }

  return { ok: true, messages, statuses }
}

// --- Pembuat payload simulasi -------------------------------------------------

export type SimulatedMessageInput = {
  /** Akun WABA penerima (wa_accounts milik agen). */
  phoneNumberId: string
  displayPhone: string
  wabaId: string
  /** Nomor calon jamaah, sudah 62xxx. */
  from: string
  nama?: string | null
  tipe: "text" | "audio" | "image"
  /** Isi teks (text) atau caption (image). Diabaikan untuk audio. */
  teks?: string
  /** Disuntikkan dari luar supaya fungsi tetap murni (route membuat id & waktu). */
  waMessageId: string
  sentAt: Date
}

/** Buat payload webhook dengan format Meta yang persis sama (dipakai /api/simulator/inbound). */
export function buildSimulatedPayload(input: SimulatedMessageInput): MetaWebhookPayload {
  const base = {
    from: input.from,
    id: input.waMessageId,
    timestamp: String(Math.floor(input.sentAt.getTime() / 1000)),
  }
  const mediaId = `sim-media-${input.waMessageId}`

  let message: Record<string, unknown>
  if (input.tipe === "text") {
    message = { ...base, type: "text", text: { body: input.teks ?? "" } }
  } else if (input.tipe === "audio") {
    message = { ...base, type: "audio", audio: { id: mediaId, mime_type: "audio/ogg; codecs=opus", voice: true } }
  } else {
    const caption = input.teks?.trim()
    message = {
      ...base,
      type: "image",
      image: { id: mediaId, mime_type: "image/jpeg", ...(caption ? { caption } : {}) },
    }
  }

  const nama = input.nama?.trim()
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: input.wabaId,
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: input.displayPhone, phone_number_id: input.phoneNumberId },
              contacts: [{ ...(nama ? { profile: { name: nama } } : {}), wa_id: input.from }],
              messages: [message],
            },
          },
        ],
      },
    ],
  }
}

export type SimulatedStatusInput = {
  /** Akun WABA pengirim (wa_accounts milik agen). */
  phoneNumberId: string
  displayPhone: string
  wabaId: string
  /** Nomor calon jamaah penerima, sudah 62xxx. */
  recipient: string
  /** wa_message_id pesan keluar yang statusnya berubah. */
  waMessageId: string
  status: "delivered" | "read"
  /** Disuntikkan dari luar supaya fungsi tetap murni. */
  at: Date
}

/**
 * Buat payload webhook `statuses[]` dengan format Meta yang persis sama (Sesi 10b).
 * Dipakai mode mock untuk centang delivered/read palsu; dibaca lewat parseInboundPayload
 * yang sama dengan webhook asli (aturan 4).
 */
export function buildSimulatedStatusPayload(input: SimulatedStatusInput): MetaWebhookPayload {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: input.wabaId,
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: input.displayPhone, phone_number_id: input.phoneNumberId },
              statuses: [
                {
                  id: input.waMessageId,
                  status: input.status,
                  timestamp: String(Math.floor(input.at.getTime() / 1000)),
                  recipient_id: input.recipient,
                },
              ],
            },
          },
        ],
      },
    ],
  }
}

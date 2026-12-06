import { describe, expect, it } from "vitest"

import type { CategoryRule } from "@/lib/core/classifyLead"
import { buildSimulatedPayload, type SimulatedMessageInput } from "@/lib/waba/payload"
import {
  InboundError,
  processInbound,
  type InboundStore,
  type LeadUpdate,
  type NewActivityRow,
  type NewLeadRow,
  type NewMessageRow,
  type StoredLead,
} from "./processInbound"

// Semua data DUMMY (aturan 5).
const USER = "user-demo"
const ACCOUNT = { id: "wa-1", user_id: USER, phone_number_id: "mock-pnid" }

const RULES: CategoryRule[] = [
  { rule_type: "completeness", target_kategori: "WARM", config: { fields: ["nama", "package_id", "jumlah_pax"] }, priority: 10, aktif: true },
  { rule_type: "keyword", target_kategori: "HOT", config: { keywords: ["kursi roda"] }, priority: 20, aktif: true },
]
const PACKAGES = [{ id: "p-turkey", nama: "Plus Turkey", keywords: ["turkey"] }]

const storedLead = (over: Partial<StoredLead> = {}): StoredLead => ({
  id: "lead-lama",
  user_id: USER,
  nama: "Pak Budi (dummy)",
  package_id: null,
  jumlah_pax: null,
  prioritas: [],
  request_khusus: null,
  field_sources: { nama: "auto" },
  kategori: "COLD",
  kategori_override: false,
  kategori_reason: null,
  kategori_saran: null,
  kategori_saran_alasan: null,
  kategori_saran_dismissed: false,
  unread_count: 2,
  last_message_at: "2026-12-05T01:00:00.000Z",
  last_inbound_at: "2026-12-05T01:00:00.000Z",
  ...over,
})

/** Store palsu di memori: menegakkan UNIQUE seperti DB + bisa disetel untuk meniru race 23505. */
class FakeStore implements InboundStore {
  leads: StoredLead[] = []
  messages: (NewMessageRow & { id: string })[] = []
  activities: NewActivityRow[] = []
  updates: { leadId: string; update: LeadUpdate }[] = []
  /** Paksa insertLead gagal 23505 (lead dibuat proses lain di antara findLead & insert). */
  leadRace: StoredLead | "hilang" | null = null
  /** Paksa insertMessage gagal 23505 walau pre-check lolos (race dua webhook yang sama). */
  messageRace = false
  /** Paksa insertMessage gagal dengan error lain. */
  messageError: string | null = null

  async findAccount(pnid: string) {
    return pnid === ACCOUNT.phone_number_id ? { id: ACCOUNT.id, user_id: ACCOUNT.user_id } : null
  }
  async messageExists(id: string) {
    return this.messages.some((m) => m.wa_message_id === id)
  }
  async findLead(userId: string, noTelp: string) {
    return this.leads.find((l) => l.user_id === userId && (l as StoredLead & { no_telp?: string }).no_telp === noTelp) ?? null
  }
  async insertLead(row: NewLeadRow) {
    if (this.leadRace) {
      if (this.leadRace !== "hilang") this.leads.push({ ...this.leadRace, no_telp: row.no_telp } as StoredLead)
      this.leadRace = null
      return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } }
    }
    const lead = { ...storedLead({ id: `lead-${this.leads.length + 1}`, nama: row.nama, field_sources: row.field_sources, unread_count: 0, last_message_at: null, last_inbound_at: null }), no_telp: row.no_telp, _row: row }
    this.leads.push(lead as StoredLead)
    return { data: lead as StoredLead, error: null }
  }
  async insertMessage(row: NewMessageRow) {
    if (this.messageError) return { data: null, error: { code: "57014", message: this.messageError } }
    if (this.messageRace || this.messages.some((m) => m.wa_message_id === row.wa_message_id)) {
      return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } }
    }
    const saved = { ...row, id: `msg-${this.messages.length + 1}` }
    this.messages.push(saved)
    return { data: { id: saved.id }, error: null }
  }
  async loadContext() {
    return { packages: PACKAGES, rules: RULES }
  }
  async updateLead(leadId: string, _userId: string, update: LeadUpdate) {
    this.updates.push({ leadId, update })
    const lead = this.leads.find((l) => l.id === leadId)!
    Object.assign(lead, update)
  }
  async insertActivities(rows: NewActivityRow[]) {
    this.activities.push(...rows)
  }
}

const payload = (over: Partial<SimulatedMessageInput> = {}) =>
  buildSimulatedPayload({
    phoneNumberId: ACCOUNT.phone_number_id,
    displayPhone: "+62 812-0000-0000",
    wabaId: "mock-waba",
    from: "6281200000099",
    nama: "Bu Siti (dummy)",
    tipe: "text",
    teks: "paket turkey 2 org",
    waMessageId: "wamid.SIM_1",
    sentAt: new Date("2026-12-06T02:00:00Z"),
    ...over,
  })

const existing = (over: Partial<StoredLead> = {}) => ({ ...storedLead(over), no_telp: "6281200000099" }) as StoredLead

describe("processInbound — alur normal", () => {
  it("kontak baru → lead dibuat (nama auto) + pesan + update + activities", async () => {
    const store = new FakeStore()
    const r = await processInbound(payload(), { isSimulated: true }, store)

    expect(r).toEqual({ ok: true, results: [{ waMessageId: "wamid.SIM_1", status: "processed", leadId: "lead-1", isNewLead: true, messageId: "msg-1" }] })
    const row = (store.leads[0] as unknown as { _row: NewLeadRow })._row
    expect(row).toEqual({
      user_id: USER,
      wa_account_id: "wa-1",
      no_telp: "6281200000099",
      nama: "Bu Siti (dummy)",
      field_sources: { nama: "auto" },
      tanggal_masuk: "2026-12-06T02:00:00.000Z",
      is_simulated: true,
    })
    expect(store.messages[0]).toMatchObject({ direction: "in", status: "received", body: "paket turkey 2 org", is_simulated: true, created_at: "2026-12-06T02:00:00.000Z" })
    expect(store.updates[0].update).toMatchObject({
      kategori: "WARM",
      package_id: "p-turkey",
      jumlah_pax: 2,
      unread_count: 1,
      last_message_at: "2026-12-06T02:00:00.000Z",
      last_inbound_at: "2026-12-06T02:00:00.000Z",
    })
    expect(store.activities.map((a) => a.type)).toEqual(["lead_created", "message_in", "field_updated", "field_updated", "category_changed"])
  })

  it("lead yang sudah ada → tidak dibuat ulang, unread +1, tanpa lead_created", async () => {
    const store = new FakeStore()
    store.leads.push(existing())
    const r = await processInbound(payload(), { isSimulated: true }, store)
    expect(r.ok && r.results[0]).toMatchObject({ status: "processed", leadId: "lead-lama", isNewLead: false })
    expect(store.leads).toHaveLength(1)
    expect(store.updates[0].update.unread_count).toBe(3)
    expect(store.activities.some((a) => a.type === "lead_created")).toBe(false)
  })

  it("pesan yang datang terlambat tidak memundurkan last_message_at", async () => {
    const store = new FakeStore()
    store.leads.push(existing({ last_message_at: "2026-12-07T00:00:00.000Z", last_inbound_at: "2026-12-07T00:00:00.000Z" }))
    await processInbound(payload(), { isSimulated: true }, store)
    expect(store.updates[0].update.last_message_at).toBe("2026-12-07T00:00:00.000Z")
  })

  it("voice note → pesan tersimpan (body null), unread +1, tanpa rule engine", async () => {
    const store = new FakeStore()
    store.leads.push(existing())
    await processInbound(payload({ tipe: "audio" }), { isSimulated: true }, store)
    expect(store.messages[0].body).toBeNull()
    expect(store.updates[0].update).toEqual({
      last_message_at: "2026-12-06T02:00:00.000Z",
      last_inbound_at: "2026-12-06T02:00:00.000Z",
      unread_count: 3,
    })
    expect(store.activities.map((a) => a.type)).toEqual(["message_in"])
  })

  it("phone_number_id tidak dikenal → diabaikan, tidak ada yang ditulis", async () => {
    const store = new FakeStore()
    const r = await processInbound(payload({ phoneNumberId: "nomor-lain" }), { isSimulated: false }, store)
    expect(r.ok && r.results[0].status).toBe("unknown_account")
    expect(store.leads).toEqual([])
    expect(store.messages).toEqual([])
  })

  it("payload bukan format Meta → ok: false", async () => {
    expect((await processInbound({ foo: 1 }, { isSimulated: true }, new FakeStore())).ok).toBe(false)
  })
})

describe("processInbound — anti-duplikat pesan (UNIQUE wa_message_id)", () => {
  it("payload yang sama dikirim 2× → 1 pesan, unread hanya +1", async () => {
    const store = new FakeStore()
    await processInbound(payload(), { isSimulated: true }, store)
    const second = await processInbound(payload(), { isSimulated: true }, store)
    expect(second.ok && second.results[0].status).toBe("duplicate")
    expect(store.messages).toHaveLength(1)
    expect(store.leads[0].unread_count).toBe(1)
  })

  it("SYARAT 1: insert pesan gagal 23505 (pre-check lolos karena race) → duplicate, berhenti dengan tenang", async () => {
    const store = new FakeStore()
    store.leads.push(existing())
    store.messageRace = true
    const r = await processInbound(payload(), { isSimulated: true }, store)
    expect(r).toEqual({ ok: true, results: [{ waMessageId: "wamid.SIM_1", status: "duplicate" }] })
    expect(store.updates).toEqual([]) // lead TIDAK di-update (unread tidak dobel)
    expect(store.activities).toEqual([])
  })

  it("error DB lain saat simpan pesan → dilempar (webhook balas 500 supaya Meta mengulang)", async () => {
    const store = new FakeStore()
    store.messageError = "timeout"
    await expect(processInbound(payload(), { isSimulated: true }, store)).rejects.toBeInstanceOf(InboundError)
    expect(store.updates).toEqual([])
  })
})

describe("processInbound — lead unik per (user_id, no_telp)", () => {
  it("SYARAT 2: insert lead gagal 23505 → ambil lead yang sudah ada lalu lanjut", async () => {
    const store = new FakeStore()
    store.leadRace = storedLead({ id: "lead-dari-proses-lain", unread_count: 0 })
    const r = await processInbound(payload(), { isSimulated: true }, store)
    expect(r.ok && r.results[0]).toMatchObject({ status: "processed", leadId: "lead-dari-proses-lain", isNewLead: false })
    expect(store.leads).toHaveLength(1) // tidak ada lead dobel
    expect(store.messages[0].lead_id).toBe("lead-dari-proses-lain")
    expect(store.updates[0].update.unread_count).toBe(1)
    expect(store.activities.some((a) => a.type === "lead_created")).toBe(false) // dicatat oleh proses yang membuat
  })

  it("23505 tetapi lead tetap tidak ditemukan → error (bukan diam-diam)", async () => {
    const store = new FakeStore()
    store.leadRace = "hilang"
    await expect(processInbound(payload(), { isSimulated: true }, store)).rejects.toThrow("tidak ditemukan")
    expect(store.messages).toEqual([])
  })
})

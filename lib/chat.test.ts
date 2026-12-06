import { describe, expect, it } from "vitest"

import { buildSimulatedPayload, parseInboundPayload } from "@/lib/waba/payload"
import {
  autoFieldsOf,
  buildActivities,
  buildLeadDataRows,
  buildThread,
  describeActivity,
  isUuid,
  toChatLead,
  toChatMessage,
  type ActivityRow,
  type ChatLeadRow,
  type ChatMessageRow,
} from "./chat"

// Semua data DUMMY (aturan 5).
const leadRow = (over: Partial<ChatLeadRow> = {}): ChatLeadRow => ({
  id: "00000000-0000-4000-8000-000000000001",
  nama: "Bu Siti (dummy)",
  no_telp: "6281200000001",
  tanggal_masuk: "2026-12-01T02:00:00.000Z",
  package_id: null,
  jumlah_pax: null,
  daerah: null,
  sumber: null,
  kategori: "COLD",
  kategori_override: false,
  kategori_reason: null,
  kategori_saran: null,
  kategori_saran_alasan: null,
  kategori_saran_dismissed: false,
  prioritas: [],
  request_khusus: null,
  keterangan: null,
  tahap: "Baru",
  field_sources: {},
  last_inbound_at: null,
  unread_count: 0,
  is_simulated: true,
  packages: null,
  follow_ups: [],
  ...over,
})

const msgRow = (over: Partial<ChatMessageRow> = {}): ChatMessageRow => ({
  id: "m1",
  direction: "in",
  body: "Assalamualaikum, paket umroh brp?",
  status: "received",
  raw: null,
  created_at: "2026-12-06T02:00:00.000Z",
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

const act = (type: ActivityRow["type"], payload: unknown, created_at = "2026-12-06T02:00:00.000Z"): ActivityRow => ({
  id: `a-${type}-${created_at}`,
  type,
  payload,
  created_at,
})

describe("autoFieldsOf", () => {
  it("hanya kolom bersumber auto", () => {
    expect(autoFieldsOf({ nama: "auto", daerah: "manual", jumlah_pax: "auto" })).toEqual(["nama", "jumlah_pax"])
  })
  it("bukan objek → kosong", () => {
    expect(autoFieldsOf(null)).toEqual([])
    expect(autoFieldsOf([])).toEqual([])
    expect(autoFieldsOf("auto")).toEqual([])
  })
})

describe("toChatLead", () => {
  it("memetakan kolom + nama paket + autoFields", () => {
    const lead = toChatLead(
      leadRow({ package_id: "p-turkey", packages: { nama: "Plus Turkey" }, jumlah_pax: 4, field_sources: { package_id: "auto" } }),
    )
    expect(lead.paket).toBe("Plus Turkey")
    expect(lead.packageId).toBe("p-turkey")
    expect(lead.jumlahPax).toBe(4)
    expect(lead.autoFields).toEqual(["package_id"])
    expect(lead.nextFollowUp).toBeNull()
  })

  it("saranHot hanya jika saran HOT, belum HOT, dan belum diabaikan (aturan 2)", () => {
    expect(toChatLead(leadRow({ kategori: "WARM", kategori_saran: "HOT" })).saranHot).toBe(true)
    expect(toChatLead(leadRow({ kategori: "HOT", kategori_saran: "HOT" })).saranHot).toBe(false)
    expect(toChatLead(leadRow({ kategori: "WARM", kategori_saran: "HOT", kategori_saran_dismissed: true })).saranHot).toBe(false)
    expect(toChatLead(leadRow({ kategori: "WARM" })).saranHot).toBe(false)
  })

  it("follow-up pending terdekat: auto → 'hari ke-N', manual → catatan", () => {
    const auto = toChatLead(leadRow({ follow_ups: [{ id: "f1", due_at: "2026-12-04T02:00:00Z", kind: "auto", sequence_day: 3, note: null }] }))
    expect(auto.nextFollowUp).toEqual({ id: "f1", dueAt: "2026-12-04T02:00:00Z", label: "Follow-up hari ke-3" })
    const manual = toChatLead(leadRow({ follow_ups: [{ id: "f2", due_at: "2026-12-09T02:00:00Z", kind: "manual", sequence_day: null, note: " Tanya DP " }] }))
    expect(manual.nextFollowUp?.label).toBe("Tanya DP")
    const noNote = toChatLead(leadRow({ follow_ups: [{ id: "f2", due_at: "2026-12-09T02:00:00Z", kind: "manual", sequence_day: null, note: null }] }))
    expect(noNote.nextFollowUp?.label).toBe("Follow-up manual")
  })
})

describe("toChatMessage / buildThread", () => {
  it("teks biasa (pesan keluar tanpa raw = teks)", () => {
    expect(toChatMessage(msgRow({ direction: "out", status: "sent", raw: null }))).toMatchObject({ kind: "text", text: "Assalamualaikum, paket umroh brp?" })
  })
  it("VN dari raw Meta → kind audio", () => {
    expect(toChatMessage(msgRow({ body: null, raw: rawOf("audio") }))).toMatchObject({ kind: "audio", text: "" })
  })
  it("gambar dengan caption → kind image + caption", () => {
    expect(toChatMessage(msgRow({ body: "brosur ini kak", raw: rawOf("image", "brosur ini kak") }))).toMatchObject({ kind: "image", text: "brosur ini kak" })
  })
  it("urut lama → baru", () => {
    const thread = buildThread([
      msgRow({ id: "b", created_at: "2026-12-06T03:00:00.000Z" }),
      msgRow({ id: "a", created_at: "2026-12-06T01:00:00.000Z" }),
    ])
    expect(thread.map((m) => m.id)).toEqual(["a", "b"])
  })
})

describe("buildLeadDataRows", () => {
  const fmt = (iso: string) => `TGL(${iso.slice(0, 10)})`

  it("kosong → null, badge otomatis hanya untuk kolom auto yang terisi", () => {
    const rows = buildLeadDataRows(
      toChatLead(
        leadRow({
          nama: "  ",
          packages: { nama: "Reguler" },
          jumlah_pax: 2,
          daerah: "Bekasi",
          field_sources: { nama: "auto", package_id: "auto", jumlah_pax: "manual", daerah: "manual" },
        }),
      ),
      fmt,
    )
    const by = Object.fromEntries(rows.map((r) => [r.label, r]))
    expect(rows).toHaveLength(10)
    expect(by["Nama"]).toEqual({ label: "Nama", value: null, auto: false }) // kosong → tanpa badge
    expect(by["Jenis Paket"]).toEqual({ label: "Jenis Paket", value: "Reguler", auto: true })
    expect(by["Jumlah Pax"]).toEqual({ label: "Jumlah Pax", value: "2 orang", auto: false })
    expect(by["Daerah"].auto).toBe(false)
    expect(by["Tanggal Masuk"].value).toBe("TGL(2026-12-01)")
    expect(by["Request khusus"].value).toBeNull()
  })
})

describe("describeActivity", () => {
  it("payload dari kode (from/to/by)", () => {
    expect(describeActivity(act("category_changed", { from: "COLD", to: "WARM", by: "system", reason: "WARM: lengkap" })).description)
      .toBe("Kategori COLD → WARM (otomatis) · WARM: lengkap")
  })
  it("payload seed (dari/ke/oleh)", () => {
    expect(describeActivity(act("category_changed", { dari: "WARM", ke: "HOT", oleh: "agen" })).description)
      .toBe("Kategori WARM → HOT (oleh agen)")
    expect(describeActivity(act("stage_changed", { dari: "Baru", ke: "Dihubungi" })).description).toBe("Tahap Baru → Dihubungi")
  })
  it("follow-up: selesai (termasuk seed lama tanpa action), dilewati, dijadwalkan (Sesi 6)", () => {
    expect(describeActivity(act("followup_done", {})).description).toBe("Follow-up selesai")
    expect(describeActivity(act("followup_done", { action: "done", by: "agen" })).description).toBe("Follow-up selesai")
    expect(describeActivity(act("followup_done", { action: "skipped", by: "agen" })).description).toBe("Follow-up dilewati")
    expect(describeActivity(act("followup_done", { action: "created", note: "Kirim brosur" })).description)
      .toBe("Follow-up dijadwalkan: Kirim brosur")
    expect(describeActivity(act("followup_done", { action: "created", note: null })).description).toBe("Follow-up dijadwalkan")
  })
  it("keputusan saran HOT oleh agen (5d)", () => {
    expect(describeActivity(act("category_changed", { from: "WARM", to: "HOT", by: "agen", reason: "Ada request khusus: '1 kamar'", action: "saran_accepted" })).description)
      .toBe("Kategori WARM → HOT (saran HOT diterima agen) · Ada request khusus: '1 kamar'")
    expect(describeActivity(act("category_changed", { from: "WARM", to: "WARM", by: "agen", reason: null, action: "saran_dismissed" })).description)
      .toBe("Saran HOT diabaikan agen")
    expect(describeActivity(act("category_changed", { from: "COLD", to: "WARM", by: "agen", reason: "Sudah telepon", action: "manual" })).description)
      .toBe("Kategori COLD → WARM (oleh agen) · Sudah telepon")
    expect(describeActivity(act("stage_changed", { from: "DP", to: "Closing", by: "agen" })).description).toBe("Tahap DP → Closing")
  })
  it("tahap otomatis oleh sistem", () => {
    expect(describeActivity(act("stage_changed", { from: "Baru", to: "Dihubungi", by: "system" })).description)
      .toBe("Tahap Baru → Dihubungi (otomatis)")
  })
  it("field_updated: label kolom + nilai; package_id tanpa uuid", () => {
    expect(describeActivity(act("field_updated", { field: "jumlah_pax", from: null, to: 4, source: "auto" })).description)
      .toBe("Jumlah Pax terisi otomatis: 4")
    expect(describeActivity(act("field_updated", { field: "prioritas", to: ["Harga", "Jadwal"], source: "auto" })).description)
      .toBe("Prioritas terisi otomatis: Harga, Jadwal")
    expect(describeActivity(act("field_updated", { field: "package_id", to: "00000000-0000-4000-8000-00000000000a", source: "auto" })).description)
      .toBe("Jenis Paket terisi otomatis")
  })
  it("field_updated oleh agen (5e): diubah / dikosongkan / nama paket dari to_label", () => {
    expect(describeActivity(act("field_updated", { field: "daerah", from: null, to: "Bekasi", source: "manual" })).description)
      .toBe("Daerah diubah agen: Bekasi")
    expect(describeActivity(act("field_updated", { field: "jumlah_pax", from: 4, to: null, source: "manual" })).description)
      .toBe("Jumlah Pax dikosongkan agen")
    expect(describeActivity(act("field_updated", { field: "prioritas", from: ["Harga"], to: [], source: "manual" })).description)
      .toBe("Prioritas dikosongkan agen")
    expect(describeActivity(act("field_updated", { field: "package_id", to: "00000000-0000-4000-8000-00000000000a", source: "manual", to_label: "Plus Dubai" })).description)
      .toBe("Jenis Paket diubah agen: Plus Dubai")
  })
  it("lead masuk & pesan masuk non-teks", () => {
    expect(describeActivity(act("lead_created", { via: "whatsapp" })).description).toBe("Lead masuk dari WhatsApp")
    expect(describeActivity(act("lead_created", { via: "seed" })).description).toBe("Lead masuk")
    expect(describeActivity(act("message_in", { kind: "audio" })).description).toBe("Pesan masuk (pesan suara)")
    expect(describeActivity(act("message_in", { kind: "text" })).description).toBe("Pesan masuk")
  })
  it("payload rusak tidak membuat error", () => {
    expect(describeActivity(act("category_changed", null)).description).toBe("Kategori diubah (oleh agen)")
    expect(describeActivity(act("field_updated", "x")).description).toBe("Data diubah agen")
  })
  it("buildActivities: terbaru di atas", () => {
    const list = buildActivities([
      act("lead_created", {}, "2026-12-01T00:00:00.000Z"),
      act("message_in", {}, "2026-12-02T00:00:00.000Z"),
    ])
    expect(list.map((a) => a.icon)).toEqual(["in", "lead"])
  })
})

describe("isUuid", () => {
  it("menerima uuid, menolak selain itu", () => {
    expect(isUuid("00000000-0000-4000-8000-000000000001")).toBe(true)
    expect(isUuid("l1")).toBe(false)
    expect(isUuid("00000000-0000-4000-8000-000000000001' or 1=1")).toBe(false)
  })
})

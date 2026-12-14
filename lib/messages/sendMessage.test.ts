import { describe, expect, it, vi } from "vitest"

import type { WabaClient } from "@/lib/waba/client"
import type { SendActivity } from "./planSend"
import { sendMessage, type NewOutboundMessage, type SendLead, type SendStore } from "./sendMessage"

// Semua data DUMMY (aturan 5).
const NOW = new Date("2026-12-06T10:00:00.000Z")
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString()

function setup(opts: { lead?: Partial<SendLead> | null; template?: { id: string; usage_count: number } | null; phone?: string | null } = {}) {
  const lead: SendLead | null =
    opts.lead === null
      ? null
      : {
          id: "lead-1",
          tahap: "Baru",
          last_inbound_at: hoursAgo(2),
          is_simulated: true,
          no_telp: "6281200000001",
          wa_account_id: "wa-1",
          ...opts.lead,
        }
  const state = {
    messages: [] as NewOutboundMessage[],
    activities: [] as SendActivity[],
    usage: new Map<string, number>(),
    touched: [] as string[],
    tahap: lead?.tahap,
  }
  const store: SendStore = {
    getLead: vi.fn(async () => lead),
    getTemplate: vi.fn(async () => (opts.template === undefined ? { id: "tpl-1", usage_count: 4 } : opts.template)),
    getPhoneNumberId: vi.fn(async () => (opts.phone === undefined ? "PNID-1" : opts.phone)),
    insertMessage: vi.fn(async (row) => {
      state.messages.push(row)
      return { id: `msg-${state.messages.length}` }
    }),
    advanceStageToDihubungi: vi.fn(async () => {
      if (state.tahap !== "Baru") return false
      state.tahap = "Dihubungi"
      return true
    }),
    touchLead: vi.fn(async (_id, at) => {
      state.touched.push(at)
    }),
    setTemplateUsage: vi.fn(async (id, n) => {
      state.usage.set(id, n)
    }),
    insertActivities: vi.fn(async (_id, list) => {
      state.activities.push(...list)
    }),
  }
  const sendText = vi.fn(async () => ({ waMessageId: "wamid.MOCK_x" }))
  const waba: WabaClient = { mode: "mock", sendText }
  const getWaba = vi.fn(() => waba)
  const deps = { store, getWaba, now: () => NOW, newId: () => "uuid-1" }
  return { store, state, sendText, getWaba, deps }
}

describe("sendMessage — lead simulasi (aturan 4)", () => {
  it("tidak pernah menyentuh WabaClient; wamid simulasi; status sent", async () => {
    const { deps, getWaba, sendText, state } = setup()
    const res = await sendMessage({ leadId: "lead-1", body: " Waalaikumsalam {nama} ", templateId: "tpl-1" }, deps)
    expect(res).toMatchObject({
      ok: true,
      waMessageId: "wamid.SIM_OUT_uuid-1",
      stageChanged: true,
      // data untuk centang palsu (Sesi 10b)
      isSimulated: true,
      recipient: "6281200000001",
      waAccountId: "wa-1",
    })
    expect(getWaba).not.toHaveBeenCalled()
    expect(sendText).not.toHaveBeenCalled()
    expect(state.messages[0]).toEqual({
      lead_id: "lead-1",
      direction: "out",
      body: "Waalaikumsalam {nama}",
      wa_message_id: "wamid.SIM_OUT_uuid-1",
      status: "sent",
      is_simulated: true,
      template_id: "tpl-1",
      created_at: NOW.toISOString(),
    })
  })
})

describe("sendMessage — lead asli", () => {
  it("lewat WabaClient dengan phone_number_id akun & nomor lead", async () => {
    const { deps, sendText, state } = setup({ lead: { is_simulated: false } })
    const res = await sendMessage({ leadId: "lead-1", body: "halo" }, deps)
    expect(sendText).toHaveBeenCalledWith({ phoneNumberId: "PNID-1", to: "6281200000001", body: "halo" })
    expect(res).toMatchObject({ ok: true, waMessageId: "wamid.MOCK_x", isSimulated: false })
    expect(state.messages[0].is_simulated).toBe(false)
  })

  it("tanpa akun WABA → 422 no_wa_account, tidak ada yang disimpan", async () => {
    const { deps, state } = setup({ lead: { is_simulated: false }, phone: null })
    expect(await sendMessage({ leadId: "lead-1", body: "halo" }, deps)).toMatchObject({ ok: false, status: 422, code: "no_wa_account" })
    expect(state.messages).toEqual([])
  })

  it("WabaClient error → 502 send_failed, tidak ada yang disimpan", async () => {
    const { deps, sendText, state } = setup({ lead: { is_simulated: false } })
    sendText.mockRejectedValueOnce(new Error("timeout"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(await sendMessage({ leadId: "lead-1", body: "halo" }, deps)).toMatchObject({ ok: false, status: 502, code: "send_failed" })
    expect(state.messages).toEqual([])
  })
})

describe("sendMessage — jendela 24 jam & validasi", () => {
  it("di luar 24 jam → 422 outside_window; WabaClient & DB tidak disentuh", async () => {
    const { deps, store, getWaba, state } = setup({ lead: { last_inbound_at: hoursAgo(30), is_simulated: false } })
    const res = await sendMessage({ leadId: "lead-1", body: "halo" }, deps)
    expect(res).toMatchObject({ ok: false, status: 422, code: "outside_window" })
    expect(getWaba).not.toHaveBeenCalled()
    expect(store.insertMessage).not.toHaveBeenCalled()
    expect(state.activities).toEqual([])
  })

  it("lead tidak ada / bukan milik agen → 404", async () => {
    const { deps } = setup({ lead: null })
    expect(await sendMessage({ leadId: "x", body: "halo" }, deps)).toMatchObject({ ok: false, status: 404, code: "not_found" })
  })

  it("teks kosong → 400", async () => {
    const { deps } = setup()
    expect(await sendMessage({ leadId: "lead-1", body: "  " }, deps)).toMatchObject({ ok: false, status: 400, code: "empty_body" })
  })
})

describe("sendMessage — efek setelah tersimpan", () => {
  it("balasan pertama: Baru → Dihubungi + log stage_changed; usage_count +1; last_message_at", async () => {
    const { deps, state } = setup()
    await sendMessage({ leadId: "lead-1", body: "halo", templateId: "tpl-1" }, deps)
    expect(state.tahap).toBe("Dihubungi")
    expect(state.usage.get("tpl-1")).toBe(5)
    expect(state.touched).toEqual([NOW.toISOString()])
    expect(state.activities.map((a) => a.type)).toEqual(["message_out", "stage_changed"])
  })

  it("tahap bukan Baru → tidak ada perubahan tahap / log tahap", async () => {
    const { deps, store, state } = setup({ lead: { tahap: "Negosiasi" } })
    const res = await sendMessage({ leadId: "lead-1", body: "halo" }, deps)
    expect(res).toMatchObject({ ok: true, stageChanged: false })
    expect(store.advanceStageToDihubungi).not.toHaveBeenCalled()
    expect(state.activities.map((a) => a.type)).toEqual(["message_out"])
  })

  it("tahap sudah diubah duluan (update bersyarat tidak kena) → tidak ada log tahap ganda", async () => {
    const { deps, store, state } = setup()
    vi.mocked(store.advanceStageToDihubungi).mockResolvedValueOnce(false)
    const res = await sendMessage({ leadId: "lead-1", body: "halo" }, deps)
    expect(res).toMatchObject({ ok: true, stageChanged: false })
    expect(state.activities.map((a) => a.type)).toEqual(["message_out"])
  })

  it("tanpa template / template sudah tidak ada → disimpan tanpa template, usage tidak diubah", async () => {
    const none = setup()
    await sendMessage({ leadId: "lead-1", body: "halo" }, none.deps)
    expect(none.store.getTemplate).not.toHaveBeenCalled()
    expect(none.state.messages[0].template_id).toBeNull()

    const gone = setup({ template: null })
    const res = await sendMessage({ leadId: "lead-1", body: "halo", templateId: "tpl-hapus" }, gone.deps)
    expect(res).toMatchObject({ ok: true, templateId: null })
    expect(gone.state.messages[0].template_id).toBeNull()
    expect(gone.store.setTemplateUsage).not.toHaveBeenCalled()
  })

  it("langkah setelah simpan gagal → kiriman tetap berhasil + warnings", async () => {
    const { deps, store } = setup()
    vi.mocked(store.insertActivities).mockRejectedValueOnce(new Error("db"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await sendMessage({ leadId: "lead-1", body: "halo" }, deps)
    expect(res).toMatchObject({ ok: true, warnings: ["activities"] })
  })
})

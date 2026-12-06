// SendStore versi asli: meneruskan panggilan sendMessage() ke Supabase memakai client SESI LOGIN
// agen (RLS: hanya data milik agen). Bukan service role. Sengaja "tipis" tanpa logika bisnis.
import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database, Json } from "@/lib/supabase/database.types"
import type { SendLead, SendStore } from "./sendMessage"

function fail(what: string, error: unknown): never {
  throw new Error(`[sendStore] ${what}: ${error instanceof Error ? error.message : JSON.stringify(error)}`)
}

export function createSupabaseSendStore(db: SupabaseClient<Database>): SendStore {
  return {
    async getLead(leadId) {
      const { data, error } = await db
        .from("leads")
        .select("id, tahap, last_inbound_at, is_simulated, no_telp, wa_account_id")
        .eq("id", leadId)
        .maybeSingle()
      if (error) fail("getLead", error)
      return data as SendLead | null
    },

    async getTemplate(templateId) {
      const { data, error } = await db.from("faq_templates").select("id, usage_count").eq("id", templateId).maybeSingle()
      if (error) fail("getTemplate", error)
      return data
    },

    async getPhoneNumberId(waAccountId) {
      let query = db.from("wa_accounts").select("phone_number_id")
      query = waAccountId ? query.eq("id", waAccountId) : query.order("is_sandbox", { ascending: false })
      const { data, error } = await query.limit(1).maybeSingle()
      if (error) fail("getPhoneNumberId", error)
      return data?.phone_number_id ?? null
    },

    async insertMessage(row) {
      const { data, error } = await db.from("messages").insert(row).select("id").single()
      if (error) fail("insertMessage", error)
      return data
    },

    async advanceStageToDihubungi(leadId) {
      const { data, error } = await db
        .from("leads")
        .update({ tahap: "Dihubungi" })
        .eq("id", leadId)
        .eq("tahap", "Baru")
        .select("id")
      if (error) fail("advanceStage", error)
      return (data ?? []).length > 0
    },

    async touchLead(leadId, at) {
      const { error } = await db.from("leads").update({ last_message_at: at }).eq("id", leadId)
      if (error) fail("touchLead", error)
    },

    async setTemplateUsage(templateId, usageCount) {
      const { error } = await db.from("faq_templates").update({ usage_count: usageCount }).eq("id", templateId)
      if (error) fail("setTemplateUsage", error)
    },

    async insertActivities(leadId, activities) {
      if (activities.length === 0) return
      const { error } = await db
        .from("activities")
        .insert(activities.map((a) => ({ lead_id: leadId, type: a.type, payload: a.payload as unknown as NonNullable<Json> })))
      if (error) fail("insertActivities", error)
    },
  }
}

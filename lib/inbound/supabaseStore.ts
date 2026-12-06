// InboundStore versi asli: meneruskan panggilan processInbound() ke Supabase (service role).
// Sengaja "tipis" tanpa logika bisnis. Error 23505 TIDAK diputuskan di sini, tetapi dikembalikan
// apa adanya ke processInbound() (yang sudah dites).
import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { CategoryRule } from "@/lib/core/classifyLead"
import type { Prioritas } from "@/lib/core/extractFields"
import type { FieldSources } from "@/lib/core/mergeFields"
import type { Database, Json } from "@/lib/supabase/database.types"

/** Kolom jsonb NOT NULL di tipe Supabase = Json tanpa null. */
type JsonValue = NonNullable<Json>
import { InboundError, type InboundStore, type StoredLead } from "./processInbound"

type LeadRow = Database["public"]["Tables"]["leads"]["Row"]

const LEAD_COLUMNS =
  "id, user_id, nama, package_id, jumlah_pax, prioritas, request_khusus, field_sources, kategori, " +
  "kategori_override, kategori_reason, kategori_saran, kategori_saran_alasan, kategori_saran_dismissed, " +
  "unread_count, last_message_at, last_inbound_at"

function toStoredLead(row: Pick<LeadRow, keyof StoredLead>): StoredLead {
  return {
    ...row,
    prioritas: row.prioritas as Prioritas[],
    field_sources: (row.field_sources ?? {}) as FieldSources,
  }
}

function fail(what: string, error: unknown): never {
  throw new InboundError(what, error)
}

export function createSupabaseInboundStore(db: SupabaseClient<Database>): InboundStore {
  return {
    async findAccount(phoneNumberId) {
      const { data, error } = await db
        .from("wa_accounts")
        .select("id, user_id")
        .eq("phone_number_id", phoneNumberId)
        .maybeSingle()
      if (error) fail("Gagal membaca wa_accounts", error)
      return data
    },

    async messageExists(waMessageId) {
      const { count, error } = await db
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("wa_message_id", waMessageId)
      if (error) fail("Gagal mengecek duplikat pesan", error)
      return (count ?? 0) > 0
    },

    async findLead(userId, noTelp) {
      const { data, error } = await db
        .from("leads")
        .select(LEAD_COLUMNS)
        .eq("user_id", userId)
        .eq("no_telp", noTelp)
        .maybeSingle()
      if (error) fail("Gagal membaca lead", error)
      return data ? toStoredLead(data as unknown as LeadRow) : null
    },

    async insertLead(row) {
      const { data, error } = await db
        .from("leads")
        .insert({ ...row, field_sources: row.field_sources as JsonValue })
        .select(LEAD_COLUMNS)
        .single()
      return { data: data ? toStoredLead(data as unknown as LeadRow) : null, error }
    },

    async insertMessage(row) {
      const { data, error } = await db
        .from("messages")
        .insert({ ...row, raw: row.raw as JsonValue })
        .select("id")
        .single()
      return { data, error }
    },

    async loadContext(userId) {
      const [packages, rules] = await Promise.all([
        db.from("packages").select("id, nama, keywords").eq("user_id", userId).eq("aktif", true).order("urutan"),
        db
          .from("category_rules")
          .select("nama, rule_type, target_kategori, config, priority, aktif")
          .eq("user_id", userId),
      ])
      if (packages.error) fail("Gagal membaca packages", packages.error)
      if (rules.error) fail("Gagal membaca category_rules", rules.error)
      return {
        packages: packages.data,
        rules: rules.data.map((r) => ({ ...r, config: (r.config ?? {}) as CategoryRule["config"] })),
      }
    },

    async updateLead(leadId, userId, update) {
      const { error } = await db
        .from("leads")
        .update({ ...update, field_sources: update.field_sources as JsonValue | undefined })
        .eq("id", leadId)
        .eq("user_id", userId)
      if (error) fail("Gagal meng-update lead", error)
    },

    async insertActivities(rows) {
      if (rows.length === 0) return
      const { error } = await db
        .from("activities")
        .insert(rows.map((r) => ({ ...r, payload: r.payload as JsonValue })))
      if (error) fail("Gagal mencatat activities", error)
    },
  }
}

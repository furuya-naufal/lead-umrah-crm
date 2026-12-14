// StatusStore versi asli: meneruskan panggilan processStatuses() ke Supabase.
// Untuk mode mock dipakai client SESI LOGIN agen (RLS: hanya pesan milik agen), bukan service role.
// Sengaja "tipis" tanpa logika bisnis.
import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/supabase/database.types"
import type { StatusStore } from "./processStatuses"

function fail(what: string, error: unknown): never {
  throw new Error(`[statusStore] ${what}: ${error instanceof Error ? error.message : JSON.stringify(error)}`)
}

export function createSupabaseStatusStore(db: SupabaseClient<Database>): StatusStore {
  return {
    async findMessage(waMessageId) {
      const { data, error } = await db
        .from("messages")
        .select("id, status")
        .eq("wa_message_id", waMessageId)
        .maybeSingle()
      if (error) fail("findMessage", error)
      return data
    },

    async updateStatus(messageId, from, to) {
      const { data, error } = await db
        .from("messages")
        .update({ status: to })
        .eq("id", messageId)
        .eq("status", from) // update bersyarat: status tidak pernah turun walau ada update bersamaan
        .select("id")
      if (error) fail("updateStatus", error)
      return (data ?? []).length > 0
    },
  }
}

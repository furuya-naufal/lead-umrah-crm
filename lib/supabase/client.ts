// Supabase client untuk BROWSER (Client Component: "use client").
// Dipakai untuk READ sederhana + Realtime. Semua WRITE lewat Route Handler (aturan 7).
import { createBrowserClient } from "@supabase/ssr"

import type { Database } from "./database.types"
import { getSupabaseEnv } from "./env"

export function createClient() {
  const { url, anonKey } = getSupabaseEnv()
  return createBrowserClient<Database>(url, anonKey)
}

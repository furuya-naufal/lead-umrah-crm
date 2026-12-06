// Supabase client SERVICE ROLE — melewati RLS. KHUSUS SERVER.
// Hanya boleh dipakai oleh processInbound() (simulator & webhook). BUKAN untuk reset demo (lihat 7b).
// `import "server-only"` membuat build gagal jika file ini ter-import dari Client Component.
import "server-only"

import { createClient } from "@supabase/supabase-js"

import type { Database } from "./database.types"
import { getSupabaseEnv } from "./env"

export function createAdminClient() {
  const { url } = getSupabaseEnv()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceKey) {
    throw new Error("Env SUPABASE_SERVICE_ROLE_KEY belum diisi (.env.local / Vercel).")
  }
  return createClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

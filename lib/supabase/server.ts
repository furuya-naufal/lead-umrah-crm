// Supabase client untuk SERVER (Server Component & Route Handler).
// Membaca sesi login dari cookie, jadi query tetap mengikuti RLS user yang login.
// Next.js 16: cookies() bersifat async → wajib di-await.
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

import type { Database } from "./database.types"
import { getSupabaseEnv } from "./env"

export async function createClient() {
  const { url, anonKey } = getSupabaseEnv()
  const cookieStore = await cookies()

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          )
        } catch {
          // Dipanggil dari Server Component (cookie tidak boleh ditulis di sana).
          // Aman diabaikan: proxy.ts (Sesi 2) yang akan menyegarkan sesi login.
        }
      },
    },
  })
}

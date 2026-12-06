// Membaca env Supabase untuk client & server.
// Catatan: process.env.NEXT_PUBLIC_... harus ditulis lengkap (bukan process.env[nama])
// supaya Next.js bisa menyisipkannya ke kode browser saat build.

export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error(
      "Env Supabase belum diisi: NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY " +
        "wajib ada di .env.local (lokal) dan di Environment Variables Vercel.",
    )
  }

  return { url, anonKey }
}

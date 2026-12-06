// Proxy Next.js 16 (pengganti middleware): jalan sebelum setiap halaman/API.
// 1. Menyegarkan sesi login Supabase (cookie).
// 2. Belum login → halaman diarahkan ke /login, API dibalas 401.
// Aturan path mana yang publik ada di lib/auth/routes.ts (fungsi murni + unit test).
// Lapisan kedua tetap RLS di database.
import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import { getRouteAccess, LOGIN_PATH } from "@/lib/auth/routes"
import type { Database } from "@/lib/supabase/database.types"
import { getSupabaseEnv } from "@/lib/supabase/env"

export async function proxy(request: NextRequest) {
  const { url, anonKey } = getSupabaseEnv()

  let response = NextResponse.next({ request })
  let sessionHeaders: Record<string, string> = {}

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        // Sesi diperbarui: tulis cookie baru ke request (untuk halaman) dan ke response (untuk browser).
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        // Header anti-cache supaya cookie sesi satu user tidak tersimpan di CDN.
        sessionHeaders = { ...sessionHeaders, ...headers }
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })

  // getClaims() memverifikasi token (bukan sekadar membaca cookie) dan menyegarkannya bila perlu.
  // Jangan menaruh kode lain di antara createServerClient dan getClaims().
  const { data } = await supabase.auth.getClaims()
  const isLoggedIn = Boolean(data?.claims?.sub)

  const { pathname, search } = request.nextUrl
  const access = getRouteAccess(request.method, pathname)

  // Response baru (redirect/401) tetap membawa cookie & header sesi yang baru disegarkan.
  const withSession = (res: NextResponse) => {
    response.cookies.getAll().forEach((cookie) => res.cookies.set(cookie))
    Object.entries(sessionHeaders).forEach(([key, value]) => res.headers.set(key, value))
    return res
  }

  if (!isLoggedIn && access === "api") {
    return withSession(
      NextResponse.json({ error: { code: "unauthorized", message: "Harus login" } }, { status: 401 }),
    )
  }

  if (!isLoggedIn && access === "page") {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = LOGIN_PATH
    loginUrl.search = ""
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname + search)
    return withSession(NextResponse.redirect(loginUrl))
  }

  if (isLoggedIn && pathname === LOGIN_PATH) {
    const homeUrl = request.nextUrl.clone()
    homeUrl.pathname = "/"
    homeUrl.search = ""
    return withSession(NextResponse.redirect(homeUrl))
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Semua path KECUALI file statis, supaya CSS/JS/gambar tidak ikut terblokir
     * dan PWA tetap bisa di-install tanpa login (Sesi 10):
     * - _next/static, _next/image (aset build Next.js)
     * - favicon.ico, manifest.webmanifest
     * - folder /icons/
     * - file gambar: svg, png, jpg, jpeg, gif, webp, ico
     */
    "/((?!_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}

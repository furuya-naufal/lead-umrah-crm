// Aturan akses route (fungsi murni, tanpa akses DB). Dipakai oleh proxy.ts.
// Keputusan user 6 Des 2026:
//   - /login publik.
//   - /api/webhooks/whatsapp publik HANYA untuk GET (verifikasi Meta) dan POST (pesan masuk).
//     Pengamannya hub.verify_token & tanda tangan X-Hub-Signature-256 (mode live).
//   - Semua path lain wajib login: halaman → redirect ke /login, /api/* → 401.

export type RouteAccess = "public" | "page" | "api"

type PublicRoute = { path: string; methods: "*" | readonly string[] }

export const PUBLIC_ROUTES: readonly PublicRoute[] = [
  { path: "/login", methods: "*" },
  { path: "/api/webhooks/whatsapp", methods: ["GET", "POST"] },
]

export const LOGIN_PATH = "/login"

/** Tentukan apakah request boleh tanpa login, atau wajib login sebagai halaman / API. */
export function getRouteAccess(method: string, pathname: string): RouteAccess {
  const m = method.toUpperCase()
  // Cocok persis (dengan toleransi 1 garis miring di akhir), bukan awalan:
  // "/api/webhooks/whatsapp-lain" dan "/api/webhooks/whatsapp/x" TIDAK publik.
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname

  const isPublic = PUBLIC_ROUTES.some(
    (r) => r.path === path && (r.methods === "*" || r.methods.includes(m)),
  )
  if (isPublic) return "public"

  return path === "/api" || path.startsWith("/api/") ? "api" : "page"
}

/**
 * Tujuan setelah login (?next=...). Hanya path internal yang diizinkan,
 * supaya halaman login tidak bisa dipakai untuk mengarahkan ke situs lain (open redirect).
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next) return "/"
  // Wajib diawali satu "/" (path internal).
  if (!next.startsWith("/")) return "/"
  // "//x.com" = alamat situs lain (protocol-relative URL).
  if (next.startsWith("//")) return "/"
  // Backslash: browser membaca "/\x.com" sebagai "//x.com".
  if (next.includes("\\")) return "/"
  // Karakter kontrol / spasi (mis. tab, newline) bisa dipakai untuk mengelabui parser URL.
  if (/[\u0000-\u001F\u007F\s]/.test(next)) return "/"
  // Jangan kembali ke halaman login itu sendiri.
  if (next === LOGIN_PATH || next.startsWith(LOGIN_PATH + "?") || next.startsWith(LOGIN_PATH + "/")) return "/"

  // Lapisan terakhir: hasil parsing harus tetap di origin yang sama.
  const base = "http://app.local"
  try {
    const url = new URL(next, base)
    if (url.origin !== base) return "/"
    return url.pathname + url.search + url.hash
  } catch {
    return "/"
  }
}

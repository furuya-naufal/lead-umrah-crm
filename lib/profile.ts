// Tampilan Profile di halaman Lainnya (Sesi 9a) — fungsi murni, tanpa akses DB.

export type ProfileRow = { nama_agen: string | null; nama_travel: string | null; is_demo: boolean }
export type WaAccountRow = { display_phone: string | null; is_sandbox: boolean }

export type ProfileView = {
  displayName: string
  travel: string | null
  email: string | null
  initials: string
  isDemo: boolean
  wa: { connected: boolean; phone: string | null; /** true = nomor mock/sandbox (tidak memanggil Meta) */ simulated: boolean }
}

/** Maks. 2 huruf besar dari 2 kata pertama; "" jika kosong. */
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean)
  return words
    .slice(0, 2)
    .map((w) => Array.from(w)[0].toUpperCase())
    .join("")
}

const clean = (s: string | null | undefined): string | null => {
  const t = (s ?? "").trim()
  return t === "" ? null : t
}

export function toProfileView(input: {
  profile: ProfileRow | null
  email: string | null
  waAccount: WaAccountRow | null
}): ProfileView {
  const email = clean(input.email)
  const displayName = clean(input.profile?.nama_agen) ?? (email ? email.split("@")[0] : "Agen")
  const wa = input.waAccount
  return {
    displayName,
    travel: clean(input.profile?.nama_travel),
    email,
    initials: initialsOf(displayName),
    isDemo: input.profile?.is_demo === true,
    wa: wa
      ? { connected: true, phone: clean(wa.display_phone), simulated: wa.is_sandbox }
      : { connected: false, phone: null, simulated: false },
  }
}

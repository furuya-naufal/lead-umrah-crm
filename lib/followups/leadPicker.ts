// Daftar lead untuk "Tambah follow-up" dari Hari Ini (Sesi 6d) — fungsi murni.
// Hanya lead yang masih berjalan (bukan Closing/Batal; server juga menolak).

export type PickLead = {
  id: string
  nama: string | null
  noTelp: string
  kategori: "COLD" | "WARM" | "HOT"
  tahap: string
}

export type PickLeadRow = {
  id: string
  nama: string | null
  no_telp: string
  kategori: "COLD" | "WARM" | "HOT"
  tahap: string
}

export function isFollowUpEligible(tahap: string): boolean {
  return tahap !== "Closing" && tahap !== "Batal"
}

export function toPickLeads(rows: readonly PickLeadRow[]): PickLead[] {
  return rows
    .filter((r) => isFollowUpEligible(r.tahap))
    .map((r) => ({ id: r.id, nama: r.nama, noTelp: r.no_telp, kategori: r.kategori, tahap: r.tahap }))
}

/** Cocok nama (tanpa peduli huruf besar/kecil) atau nomor (angka saja, 08… = 628…). Query kosong = cocok. Dipakai juga Rekap. */
export function matchesNameOrPhone(lead: { nama: string | null; noTelp: string }, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const digits = q.replace(/\D/g, "")
  // 0812… → 62812… supaya cocok dengan format no_telp di DB.
  const phoneQuery = digits.startsWith("0") ? `62${digits.slice(1)}` : digits
  return (lead.nama ?? "").toLowerCase().includes(q) || (phoneQuery.length >= 3 && lead.noTelp.includes(phoneQuery))
}

/** Cari berdasarkan nama atau nomor. */
export function filterPickLeads(leads: readonly PickLead[], query: string): PickLead[] {
  return leads.filter((l) => matchesNameOrPhone(l, query))
}

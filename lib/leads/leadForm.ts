// Form "Ubah data lead" (Sesi 5e) — fungsi murni.
// toLeadForm: isi awal form dari data lead (disimpan sebagai snapshot saat sheet dibuka).
// formToEdits: HANYA kolom yang diubah agen dibanding snapshot → body PATCH /api/leads/:id.
// Kolom yang tidak disentuh tidak dikirim, jadi tidak menimpa kolom yang baru saja diisi
// otomatis oleh pesan masuk selama sheet terbuka (aturan 3).

import type { Prioritas } from "@/lib/core/extractFields"
import type { LeadEdits, Sumber } from "./planLeadEdit"

export type LeadForm = {
  nama: string
  package_id: string
  jumlah_pax: string
  daerah: string
  sumber: Sumber | ""
  prioritas: Prioritas[]
  request_khusus: string
  keterangan: string
}

export type LeadFormSource = {
  nama: string | null
  packageId: string | null
  jumlahPax: number | null
  daerah: string | null
  sumber: string | null
  prioritas: string[]
  requestKhusus: string | null
  keterangan: string | null
}

export function toLeadForm(lead: LeadFormSource): LeadForm {
  return {
    nama: lead.nama ?? "",
    package_id: lead.packageId ?? "",
    jumlah_pax: lead.jumlahPax?.toString() ?? "",
    daerah: lead.daerah ?? "",
    sumber: (lead.sumber ?? "") as Sumber | "",
    prioritas: [...lead.prioritas] as Prioritas[],
    request_khusus: lead.requestKhusus ?? "",
    keterangan: lead.keterangan ?? "",
  }
}

/** "" → null; angka bulat → number; selain itu NaN (ditolak server, form juga mencegah). */
export function parsePax(value: string): number | null {
  const t = value.trim()
  if (t === "") return null
  return /^\d+$/.test(t) ? Number(t) : Number.NaN
}

const nullIfEmpty = (v: string) => (v.trim() === "" ? null : v)
const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x))

export function formToEdits(initial: LeadForm, form: LeadForm): LeadEdits {
  const edits: LeadEdits = {}
  if (form.nama.trim() !== initial.nama.trim()) edits.nama = nullIfEmpty(form.nama)
  if (form.package_id !== initial.package_id) edits.package_id = form.package_id || null
  if (form.jumlah_pax.trim() !== initial.jumlah_pax.trim()) edits.jumlah_pax = parsePax(form.jumlah_pax)
  if (form.daerah.trim() !== initial.daerah.trim()) edits.daerah = nullIfEmpty(form.daerah)
  if (form.sumber !== initial.sumber) edits.sumber = form.sumber || null
  if (!sameSet(form.prioritas, initial.prioritas)) edits.prioritas = form.prioritas
  if (form.request_khusus.trim() !== initial.request_khusus.trim()) edits.request_khusus = nullIfEmpty(form.request_khusus)
  if (form.keterangan.trim() !== initial.keterangan.trim()) edits.keterangan = nullIfEmpty(form.keterangan)
  return edits
}

// --- Tambah lead manual (Sesi 9c) -------------------------------------------------------------

export type NewLeadForm = LeadForm & { no_telp: string }

export function emptyNewLeadForm(): NewLeadForm {
  return { no_telp: "", ...toLeadForm({ nama: null, packageId: null, jumlahPax: null, daerah: null, sumber: null, prioritas: [], requestKhusus: null, keterangan: null }) }
}

/** Body POST /api/leads: nomor + HANYA kolom yang diisi agen (kolom kosong tidak dikirim). */
export function formToCreateBody(form: NewLeadForm): { no_telp: string } & LeadEdits {
  const body: { no_telp: string } & LeadEdits = { no_telp: form.no_telp.trim() }
  const blank = toLeadForm({ nama: null, packageId: null, jumlahPax: null, daerah: null, sumber: null, prioritas: [], requestKhusus: null, keterangan: null })
  return { ...body, ...formToEdits(blank, form) }
}

// Bentuk (Zod) kolom Data Lead yang bisa diisi agen — dipakai bersama oleh
// PATCH /api/leads/:id (edit) dan POST /api/leads (tambah manual), supaya batasnya selalu sama.
import { z } from "zod"

import { LIMITS, PRIORITAS_VALUES, SUMBER_VALUES } from "./planLeadEdit"

const text = (max: number) => z.string().max(max).nullable()

export const leadFieldShape = {
  nama: text(LIMITS.nama),
  package_id: z.uuid().nullable(),
  jumlah_pax: z.number().int().min(LIMITS.paxMin).max(LIMITS.paxMax).nullable(),
  daerah: text(LIMITS.daerah),
  sumber: z.enum(SUMBER_VALUES).nullable(),
  prioritas: z.array(z.enum(PRIORITAS_VALUES)).max(PRIORITAS_VALUES.length),
  request_khusus: text(LIMITS.request_khusus),
  keterangan: text(LIMITS.keterangan),
}

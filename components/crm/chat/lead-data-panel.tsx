'use client'

import { useState } from 'react'
import { ChevronDown, ClipboardList, Pencil } from 'lucide-react'
import { AutoTag, CategoryBadge } from '@/components/crm/badges'
import { formatDate, formatPhone } from '@/lib/format'
import type { Lead, LeadField } from '@/lib/types'
import { cn } from '@/lib/utils'
import { LeadEditSheet } from './lead-edit-sheet'

export function LeadDataPanel({ lead }: { lead: Lead }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)

  const rows: { label: string; value: React.ReactNode; field?: LeadField; empty: boolean }[] = [
    { label: 'Nama', value: lead.nama, field: 'nama', empty: !lead.nama },
    { label: 'No Telp', value: formatPhone(lead.noTelp), empty: false },
    { label: 'Tanggal Masuk', value: formatDate(lead.tanggalMasuk), empty: false },
    { label: 'Jenis Paket', value: lead.jenisPaket, field: 'jenisPaket', empty: !lead.jenisPaket },
    { label: 'Jumlah Pax', value: lead.jumlahPax ? `${lead.jumlahPax} orang` : null, field: 'jumlahPax', empty: !lead.jumlahPax },
    { label: 'Daerah', value: lead.daerah, field: 'daerah', empty: !lead.daerah },
    { label: 'Klasifikasi Sumber', value: lead.sumber, empty: false },
    { label: 'Kategori', value: <CategoryBadge kategori={lead.kategori} />, empty: false },
    { label: 'Prioritas', value: lead.prioritas.join(', '), field: 'prioritas', empty: lead.prioritas.length === 0 },
    { label: 'Keterangan', value: lead.keterangan, field: 'keterangan', empty: !lead.keterangan },
  ]
  const filled = rows.filter((r) => !r.empty).length

  return (
    <section className="border-b bg-card">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="lead-data"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left hover:bg-muted"
      >
        <ClipboardList className="size-5 text-primary" aria-hidden />
        <span className="font-semibold">Data Lead</span>
        <span className="text-sm text-muted-foreground">
          {filled}/10 terisi
        </span>
        <span className="ml-auto h-1.5 w-16 overflow-hidden rounded-full bg-muted" aria-hidden>
          <span className="block h-full rounded-full bg-primary" style={{ width: `${filled * 10}%` }} />
        </span>
        <ChevronDown className={cn('size-5 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div id="lead-data" className="max-h-[42dvh] overflow-y-auto px-4 pb-4">
          <dl className="divide-y rounded-xl border">
            {rows.map((r) => (
              <div key={r.label} className="flex items-start gap-3 px-3 py-2.5">
                <dt className="w-32 shrink-0 text-sm text-muted-foreground">{r.label}</dt>
                <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-sm font-medium">
                  {r.empty ? <span className="font-normal text-muted-foreground italic">Belum diisi</span> : r.value}
                  {r.field && !r.empty && lead.autoFields.includes(r.field) && <AutoTag />}
                </dd>
              </div>
            ))}
          </dl>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-primary font-semibold text-primary hover:bg-primary-soft"
          >
            <Pencil className="size-5" aria-hidden />
            Ubah data lead
          </button>
        </div>
      )}

      <LeadEditSheet lead={lead} open={editing} onOpenChange={setEditing} />
    </section>
  )
}

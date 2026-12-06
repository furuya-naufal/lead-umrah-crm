'use client'

import { useState } from 'react'
import { ChevronDown, ClipboardList, Pencil } from 'lucide-react'
import { AutoTag } from '@/components/crm/badges'
import { buildLeadDataRows, type ChatLead } from '@/lib/chat'
import { formatDate, formatPhone } from '@/lib/format'
import { cn } from '@/lib/utils'
import { LeadEditSheet } from './lead-edit-sheet'

// 5e: tombol "Ubah data lead" → PATCH /api/leads/:id (field_sources = manual, kategori dihitung ulang).
export function LeadDataPanel({ lead, onChanged }: { lead: ChatLead; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const rows = buildLeadDataRows(lead, formatDate).map((r) =>
    r.label === 'No Telp' && r.value ? { ...r, value: formatPhone(r.value) } : r,
  )
  const filled = rows.filter((r) => r.value !== null).length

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
          {filled}/{rows.length} terisi
        </span>
        <span className="ml-auto h-1.5 w-16 overflow-hidden rounded-full bg-muted" aria-hidden>
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(filled / rows.length) * 100}%` }} />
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
                  {r.value === null ? <span className="font-normal text-muted-foreground italic">Belum diisi</span> : r.value}
                  {r.auto && <AutoTag />}
                </dd>
              </div>
            ))}
          </dl>
          {lead.kategoriReason && (
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">Alasan kategori:</span> {lead.kategoriReason}
            </p>
          )}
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

      <LeadEditSheet lead={lead} open={editing} onOpenChange={setEditing} onSaved={onChanged} />
    </section>
  )
}

'use client'

import { useState } from 'react'
import { AutoTag } from '@/components/crm/badges'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { Button } from '@/components/ui/button'
import { PAKET_OPTIONS, PRIORITAS_OPTIONS, SUMBER_OPTIONS } from '@/lib/stages'
import { useCrm } from '@/lib/store'
import type { JenisPaket, Lead, LeadField, Prioritas, Sumber } from '@/lib/types'
import { cn } from '@/lib/utils'

const inputCls =
  'h-12 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40'

function FieldLabel({ htmlFor, label, auto }: { htmlFor?: string; label: string; auto?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
      {label}
      {auto && <AutoTag />}
    </label>
  )
}

export function LeadEditSheet({
  lead,
  open,
  onOpenChange,
}: {
  lead: Lead
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { updateLead } = useCrm()
  const [form, setForm] = useState(() => toForm(lead))

  const auto = (f: LeadField) => lead.autoFields.includes(f)

  const save = () => {
    const patch: Partial<Lead> = {
      nama: form.nama.trim(),
      jenisPaket: (form.jenisPaket || null) as JenisPaket | null,
      jumlahPax: form.jumlahPax ? Math.max(1, Number(form.jumlahPax)) : null,
      daerah: form.daerah.trim(),
      sumber: form.sumber,
      prioritas: form.prioritas,
      keterangan: form.keterangan.trim(),
    }
    const touched: LeadField[] = []
    if (patch.nama !== lead.nama) touched.push('nama')
    if (patch.jenisPaket !== lead.jenisPaket) touched.push('jenisPaket')
    if (patch.jumlahPax !== lead.jumlahPax) touched.push('jumlahPax')
    if (patch.daerah !== lead.daerah) touched.push('daerah')
    if (patch.prioritas?.join() !== lead.prioritas.join()) touched.push('prioritas')
    if (patch.keterangan !== lead.keterangan) touched.push('keterangan')
    updateLead(lead.id, patch, touched)
    onOpenChange(false)
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (o) setForm(toForm(lead))
        onOpenChange(o)
      }}
      title="Ubah data lead"
      description="Kolom bertanda OTOMATIS diisi dari chat. Silakan koreksi bila perlu."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div>
          <FieldLabel htmlFor="f-nama" label="Nama" auto={auto('nama')} />
          <input id="f-nama" className={inputCls} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} />
        </div>
        <div>
          <FieldLabel htmlFor="f-paket" label="Jenis Paket" auto={auto('jenisPaket')} />
          <select
            id="f-paket"
            className={inputCls}
            value={form.jenisPaket}
            onChange={(e) => setForm({ ...form, jenisPaket: e.target.value })}
          >
            <option value="">Belum dipilih</option>
            {PAKET_OPTIONS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="f-pax" label="Jumlah Pax" auto={auto('jumlahPax')} />
            <input
              id="f-pax"
              type="number"
              inputMode="numeric"
              min={1}
              className={inputCls}
              value={form.jumlahPax}
              onChange={(e) => setForm({ ...form, jumlahPax: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel htmlFor="f-sumber" label="Sumber" />
            <select
              id="f-sumber"
              className={inputCls}
              value={form.sumber}
              onChange={(e) => setForm({ ...form, sumber: e.target.value as Sumber })}
            >
              {SUMBER_OPTIONS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="f-daerah" label="Daerah" auto={auto('daerah')} />
          <input id="f-daerah" className={inputCls} value={form.daerah} onChange={(e) => setForm({ ...form, daerah: e.target.value })} />
        </div>
        <fieldset>
          <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
            Prioritas {auto('prioritas') && <AutoTag />}
          </legend>
          <div className="flex gap-2">
            {PRIORITAS_OPTIONS.map((p) => {
              const on = form.prioritas.includes(p)
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setForm({
                      ...form,
                      prioritas: on ? form.prioritas.filter((x) => x !== p) : [...form.prioritas, p],
                    })
                  }
                  className={cn(
                    'h-12 flex-1 rounded-xl border-2 font-semibold transition-colors',
                    on ? 'border-primary bg-primary-soft text-accent-foreground' : 'border-border bg-card hover:bg-muted',
                  )}
                >
                  {p}
                </button>
              )
            })}
          </div>
        </fieldset>
        <div>
          <FieldLabel htmlFor="f-ket" label="Keterangan" auto={auto('keterangan')} />
          <textarea
            id="f-ket"
            rows={3}
            className="w-full resize-none rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            value={form.keterangan}
            onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
          />
        </div>
        <Button type="submit" size="xl" className="w-full">
          Simpan data
        </Button>
      </form>
    </BottomSheet>
  )
}

function toForm(lead: Lead) {
  return {
    nama: lead.nama,
    jenisPaket: lead.jenisPaket ?? '',
    jumlahPax: lead.jumlahPax?.toString() ?? '',
    daerah: lead.daerah,
    sumber: lead.sumber,
    prioritas: [...lead.prioritas] as Prioritas[],
    keterangan: lead.keterangan,
  }
}

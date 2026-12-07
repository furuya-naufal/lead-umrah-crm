'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { AutoTag } from '@/components/crm/badges'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { Button } from '@/components/ui/button'
import type { ChatLead } from '@/lib/chat'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { formToEdits, parsePax, toLeadForm, type LeadForm } from '@/lib/leads/leadForm'
import { LIMITS, PRIORITAS_VALUES, SUMBER_VALUES } from '@/lib/leads/planLeadEdit'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

const inputCls =
  'h-12 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40'

type PackageOption = { id: string; nama: string; aktif: boolean }

export function FieldLabel({ htmlFor, label, auto }: { htmlFor?: string; label: string; auto?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
      {label}
      {auto && <AutoTag />}
    </label>
  )
}

/** Paket milik agen (READ via RLS): yang aktif sesuai urutan + paket lead sekarang walau nonaktif. */
export function usePackages(open: boolean, currentId: string | null): PackageOption[] {
  const [packages, setPackages] = useState<PackageOption[]>([])
  useEffect(() => {
    if (!open) return
    let cancelled = false
    createClient()
      .from('packages')
      .select('id, nama, aktif')
      .order('urutan', { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) console.error('[lead-edit] gagal memuat paket', error)
        setPackages(data ?? [])
      })
    return () => {
      cancelled = true
    }
  }, [open])
  return packages.filter((p) => p.aktif || p.id === currentId)
}

// Sesi 5e: PATCH /api/leads/:id. Hanya kolom yang diubah agen yang dikirim → field_sources = manual
// (aturan 3: tidak ditimpa sistem). Kategori COLD/WARM & saran HOT dihitung ulang di server.
export function LeadEditSheet({
  lead,
  open,
  onOpenChange,
  onSaved,
}: {
  lead: ChatLead
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Muat ulang data Chat (ditunggu sebelum sheet ditutup; tidak menunggu Realtime). */
  onSaved: () => Promise<void>
}) {
  const [form, setForm] = useState<LeadForm>(() => toLeadForm(lead))
  /** Isi form saat sheet dibuka — pembanding untuk mencari kolom yang diubah agen. */
  const [initial, setInitial] = useState<LeadForm>(form)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef(createInFlightGuard())

  // Sheet dibuka oleh induk (prop `open`), bukan lewat onOpenChange → reset di sini setiap kali
  // `open` berubah jadi true, supaya form & snapshot memakai data lead TERBARU.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      const fresh = toLeadForm(lead)
      setInitial(fresh)
      setForm(fresh)
      setError(null)
    }
  }
  const packages = usePackages(open, lead.packageId)

  const auto = (field: string) => lead.autoFields.includes(field)
  const set = <K extends keyof LeadForm>(key: K, value: LeadForm[K]) => setForm((f) => ({ ...f, [key]: value }))

  const pax = parsePax(form.jumlah_pax)
  const paxInvalid = pax !== null && (Number.isNaN(pax) || pax < LIMITS.paxMin || pax > LIMITS.paxMax)
  const edits = formToEdits(initial, form)
  const dirty = Object.keys(edits).length > 0

  // Terkunci sampai respons + muat ulang selesai (tap Simpan kedua diabaikan).
  const save = () => {
    if (!dirty || paxInvalid) return
    void guard.current.run(async () => {
      setPending(true)
      setError(null)
      try {
        const res = await fetch(`/api/leads/${lead.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(edits),
        })
        if (res.ok) {
          await onSaved() // panel langsung menampilkan data baru
          onOpenChange(false)
          return
        }
        const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
        setError(data?.error?.message ?? 'Gagal menyimpan. Coba lagi.')
      } catch {
        setError('Gagal menyimpan. Periksa internet Anda, lalu coba lagi.')
      } finally {
        setPending(false)
      }
    })
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (!pending) onOpenChange(o)
      }}
      title="Ubah data lead"
      description="Kolom bertanda OTOMATIS diisi dari chat. Kolom yang Anda ubah tidak akan ditimpa sistem."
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
          <input id="f-nama" className={inputCls} maxLength={LIMITS.nama} value={form.nama} onChange={(e) => set('nama', e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="f-paket" label="Jenis Paket" auto={auto('package_id')} />
          <select id="f-paket" className={inputCls} value={form.package_id} onChange={(e) => set('package_id', e.target.value)}>
            <option value="">Belum dipilih</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
                {!p.aktif ? ' (nonaktif)' : ''}
              </option>
            ))}
            {/* Daftar paket belum termuat → tetap tampilkan pilihan sekarang. */}
            {lead.packageId && !packages.some((p) => p.id === lead.packageId) && (
              <option value={lead.packageId}>{lead.paket ?? 'Paket sekarang'}</option>
            )}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="f-pax" label="Jumlah Pax" auto={auto('jumlah_pax')} />
            <input
              id="f-pax"
              type="number"
              inputMode="numeric"
              min={LIMITS.paxMin}
              max={LIMITS.paxMax}
              aria-invalid={paxInvalid}
              aria-describedby={paxInvalid ? 'f-pax-err' : undefined}
              className={cn(inputCls, paxInvalid && 'border-destructive')}
              value={form.jumlah_pax}
              onChange={(e) => set('jumlah_pax', e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="f-sumber" label="Sumber" auto={auto('sumber')} />
            <select id="f-sumber" className={inputCls} value={form.sumber} onChange={(e) => set('sumber', e.target.value as LeadForm['sumber'])}>
              <option value="">Belum dipilih</option>
              {SUMBER_VALUES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        {paxInvalid && (
          <p id="f-pax-err" className="-mt-2 text-sm text-destructive">
            Jumlah Pax harus angka {LIMITS.paxMin}–{LIMITS.paxMax}, atau dikosongkan.
          </p>
        )}
        <div>
          <FieldLabel htmlFor="f-daerah" label="Daerah" auto={auto('daerah')} />
          <input id="f-daerah" className={inputCls} maxLength={LIMITS.daerah} value={form.daerah} onChange={(e) => set('daerah', e.target.value)} />
        </div>
        <fieldset>
          <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
            Prioritas {auto('prioritas') && <AutoTag />}
          </legend>
          <div className="flex gap-2">
            {PRIORITAS_VALUES.map((p) => {
              const on = form.prioritas.includes(p)
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set('prioritas', on ? form.prioritas.filter((x) => x !== p) : [...form.prioritas, p])}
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
          <FieldLabel htmlFor="f-req" label="Request khusus" auto={auto('request_khusus')} />
          <input
            id="f-req"
            className={inputCls}
            maxLength={LIMITS.request_khusus}
            placeholder="Contoh: 1 kamar sekeluarga, kursi roda"
            value={form.request_khusus}
            onChange={(e) => set('request_khusus', e.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="f-ket" label="Keterangan" auto={auto('keterangan')} />
          <textarea
            id="f-ket"
            rows={3}
            maxLength={LIMITS.keterangan}
            className="w-full resize-none rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            value={form.keterangan}
            onChange={(e) => set('keterangan', e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-center text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="xl" className="w-full" disabled={!dirty || paxInvalid || pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {pending ? 'Menyimpan…' : 'Simpan data'}
        </Button>
        {!dirty && <p className="-mt-2 text-center text-sm text-muted-foreground">Belum ada perubahan.</p>}
      </form>
    </BottomSheet>
  )
}

'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { FieldLabel, usePackages } from '@/components/crm/chat/lead-edit-sheet'
import { Button } from '@/components/ui/button'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { emptyNewLeadForm, formToCreateBody, parsePax, type NewLeadForm } from '@/lib/leads/leadForm'
import { LIMITS, PRIORITAS_VALUES, SUMBER_VALUES } from '@/lib/leads/planLeadEdit'
import { normalizePhone } from '@/lib/waba/payload'
import { cn } from '@/lib/utils'

const inputCls =
  'h-12 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40'

type Duplicate = { id: string; message: string }

// Tambah lead MANUAL (Sesi 9c): POST /api/leads. Tombol terkunci sampai respons selesai (inFlightGuard).
// Berhasil → buka Chat lead baru (di luar 24 jam: "Buka di WhatsApp"). Nomor sudah ada (409) →
// pesan + tombol ke lead lama. Follow-up 3/5/7 dibuat otomatis oleh database.
export function AddLeadSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const [form, setForm] = useState<NewLeadForm>(emptyNewLeadForm)
  const [touchedPhone, setTouchedPhone] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [duplicate, setDuplicate] = useState<Duplicate | null>(null)
  const guard = useRef(createInFlightGuard())
  const packages = usePackages(open, null)

  // Dibuka oleh induk (prop `open`) → reset setiap kali dibuka (pola 5e).
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setForm(emptyNewLeadForm())
      setTouchedPhone(false)
      setError(null)
      setDuplicate(null)
    }
  }

  const set = <K extends keyof NewLeadForm>(key: K, value: NewLeadForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    if (key === 'no_telp') setDuplicate(null)
  }

  const phoneOk = normalizePhone(form.no_telp) !== null
  const phoneInvalid = touchedPhone && !phoneOk
  const pax = parsePax(form.jumlah_pax)
  const paxInvalid = pax !== null && (Number.isNaN(pax) || pax < LIMITS.paxMin || pax > LIMITS.paxMax)

  const save = () => {
    setTouchedPhone(true)
    if (!phoneOk || paxInvalid) return
    void guard.current.run(async () => {
      setPending(true)
      setError(null)
      setDuplicate(null)
      try {
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formToCreateBody(form)),
        })
        const data = (await res.json().catch(() => null)) as {
          id?: string
          error?: { message?: string }
          existing_lead?: { id: string } | null
        } | null
        if (res.ok && data?.id) {
          onOpenChange(false)
          router.push(`/chat/${data.id}`)
          return
        }
        if (res.status === 409 && data?.existing_lead) {
          setDuplicate({ id: data.existing_lead.id, message: data.error?.message ?? 'Nomor ini sudah terdaftar.' })
          return
        }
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
      title="Tambah lead"
      description="Untuk calon jamaah yang menghubungi lewat cara lain. Hanya nomor WhatsApp yang wajib. Follow-up hari ke-3, 5, 7 dibuat otomatis."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div>
          <FieldLabel htmlFor="n-telp" label="Nomor WhatsApp (wajib)" />
          <input
            id="n-telp"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="0812 3456 7890"
            aria-invalid={phoneInvalid}
            aria-describedby={phoneInvalid ? 'n-telp-err' : undefined}
            className={cn(inputCls, phoneInvalid && 'border-destructive')}
            value={form.no_telp}
            onChange={(e) => set('no_telp', e.target.value)}
            onBlur={() => setTouchedPhone(true)}
          />
          {phoneInvalid && (
            <p id="n-telp-err" className="mt-1 text-sm text-destructive">
              Nomor tidak valid. Contoh: 0812 3456 7890 atau 62812…
            </p>
          )}
        </div>
        <div>
          <FieldLabel htmlFor="n-nama" label="Nama" />
          <input id="n-nama" className={inputCls} maxLength={LIMITS.nama} value={form.nama} onChange={(e) => set('nama', e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="n-paket" label="Jenis Paket" />
          <select id="n-paket" className={inputCls} value={form.package_id} onChange={(e) => set('package_id', e.target.value)}>
            <option value="">Belum dipilih</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="n-pax" label="Jumlah Pax" />
            <input
              id="n-pax"
              type="number"
              inputMode="numeric"
              min={LIMITS.paxMin}
              max={LIMITS.paxMax}
              aria-invalid={paxInvalid}
              className={cn(inputCls, paxInvalid && 'border-destructive')}
              value={form.jumlah_pax}
              onChange={(e) => set('jumlah_pax', e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="n-sumber" label="Sumber" />
            <select id="n-sumber" className={inputCls} value={form.sumber} onChange={(e) => set('sumber', e.target.value as NewLeadForm['sumber'])}>
              <option value="">Belum dipilih</option>
              {SUMBER_VALUES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        {paxInvalid && (
          <p className="-mt-2 text-sm text-destructive">
            Jumlah Pax harus angka {LIMITS.paxMin}–{LIMITS.paxMax}, atau dikosongkan.
          </p>
        )}
        <div>
          <FieldLabel htmlFor="n-daerah" label="Daerah" />
          <input id="n-daerah" className={inputCls} maxLength={LIMITS.daerah} value={form.daerah} onChange={(e) => set('daerah', e.target.value)} />
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Prioritas</legend>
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
          <FieldLabel htmlFor="n-req" label="Request khusus" />
          <input
            id="n-req"
            className={inputCls}
            maxLength={LIMITS.request_khusus}
            placeholder="Contoh: 1 kamar sekeluarga, kursi roda"
            value={form.request_khusus}
            onChange={(e) => set('request_khusus', e.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="n-ket" label="Keterangan" />
          <textarea
            id="n-ket"
            rows={3}
            maxLength={LIMITS.keterangan}
            className="w-full resize-none rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            value={form.keterangan}
            onChange={(e) => set('keterangan', e.target.value)}
          />
        </div>

        {duplicate && (
          <div role="alert" className="rounded-xl border border-destructive/40 p-3">
            <p className="text-sm font-medium text-destructive">{duplicate.message}</p>
            <Button
              type="button"
              size="xl"
              variant="outline"
              className="mt-3 w-full"
              onClick={() => {
                onOpenChange(false)
                router.push(`/chat/${duplicate.id}`)
              }}
            >
              Buka lead lama
            </Button>
          </div>
        )}
        {error && (
          <p role="alert" className="text-center text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="xl" className="w-full" disabled={pending || !phoneOk || paxInvalid}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {pending ? 'Menyimpan…' : 'Simpan lead'}
        </Button>
      </form>
    </BottomSheet>
  )
}

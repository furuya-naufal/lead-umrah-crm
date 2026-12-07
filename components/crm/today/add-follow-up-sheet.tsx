'use client'

import { useRef, useState } from 'react'
import { CalendarDays, CalendarPlus, Check, Loader2, Sunrise } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { Button } from '@/components/ui/button'
import { formatDateTimeShort } from '@/lib/format'
import { jakartaDateString, presetDueAt } from '@/lib/followups/jakarta'
import { MAX_NOTE_LENGTH } from '@/lib/followups/planFollowUp'
import { resolveDueAt, type DuePick } from '@/lib/followups/pickDueAt'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { useFollowupTime } from './use-followup-time'
import { cn } from '@/lib/utils'
import { followUpActions } from './follow-up-actions'
import { notifyFollowUpsChanged } from './followup-events'

// Tambah follow-up MANUAL (Sesi 6d), dipakai dari Hari Ini dan header Chat. Sistem hanya
// mengingatkan (aturan 1). Jam asli, zona WIB. Tombol terkunci sampai respons + muat ulang selesai;
// `onAdded` = muat ulang data layar pemanggil.
export function AddFollowUpSheet({
  leadId,
  leadName,
  open,
  onOpenChange,
  onAdded,
}: {
  leadId: string
  leadName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdded: () => Promise<void>
}) {
  const [pick, setPick] = useState<DuePick>('besok')
  const [customDate, setCustomDate] = useState(() => jakartaDateString(new Date(), 7))
  // null = belum diubah agen → memakai jam pengaturan (profiles.followup_time)
  const [customTime, setCustomTime] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState<Date>(() => new Date())
  const guard = useRef(createInFlightGuard())
  const followupTime = useFollowupTime(open)
  const effectiveCustomTime = customTime ?? followupTime

  // Dibuka oleh induk (prop `open`) → reset setiap kali dibuka (pola 5e).
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      const t = new Date()
      setNow(t)
      setPick('besok')
      setCustomDate(jakartaDateString(t, 7))
      setCustomTime(null)
      setNote('')
      setError(null)
    }
  }

  const options: { id: DuePick; label: string; detail: string; icon: typeof Sunrise }[] = [
    { id: 'besok', label: 'Besok', detail: formatDateTimeShort(presetDueAt(now, 1, followupTime), now), icon: Sunrise },
    { id: 'tiga', label: '3 hari lagi', detail: formatDateTimeShort(presetDueAt(now, 3, followupTime), now), icon: CalendarPlus },
    { id: 'custom', label: 'Pilih tanggal', detail: 'Atur sendiri tanggal dan jam', icon: CalendarDays },
  ]

  const dueAt = resolveDueAt(pick, now, { date: customDate, time: effectiveCustomTime }, followupTime)

  const save = () =>
    guard.current.run(async () => {
      const due = resolveDueAt(pick, new Date(), { date: customDate, time: effectiveCustomTime }, followupTime)
      if (!due) {
        setError('Isi tanggal dan jam dengan benar.')
        return
      }
      setPending(true)
      setError(null)
      try {
        const res = await followUpActions.create(leadId, due, note.trim())
        if (!res.ok) {
          setError(res.message)
          return
        }
        await onAdded()
        notifyFollowUpsChanged()
        onOpenChange(false)
      } finally {
        setPending(false)
      }
    })

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => !pending && onOpenChange(o)}
      title="Tambah follow-up"
      description={`Pengingat untuk ${leadName} akan muncul di tab Hari Ini. Sistem hanya mengingatkan, tidak mengirim pesan.`}
    >
      <fieldset>
        <legend className="sr-only">Kapan follow-up?</legend>
        <div className="flex flex-col gap-2">
          {options.map((opt) => {
            const active = pick === opt.id
            const Icon = opt.icon
            return (
              <label
                key={opt.id}
                className={cn(
                  'flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition-colors',
                  active ? 'border-primary bg-primary-soft' : 'border-border bg-card hover:bg-muted',
                )}
              >
                <input type="radio" name="followup" checked={active} onChange={() => setPick(opt.id)} className="sr-only" />
                <Icon className={cn('size-6 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} aria-hidden />
                <span className="flex-1">
                  <span className="block font-semibold">{opt.label}</span>
                  <span className="block text-sm text-muted-foreground">{opt.detail}</span>
                </span>
                {active && <Check className="size-5 text-primary" aria-hidden />}
              </label>
            )
          })}
        </div>
      </fieldset>

      {pick === 'custom' && (
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Tanggal</span>
            <input
              type="date"
              value={customDate}
              min={jakartaDateString(now)}
              onChange={(e) => setCustomDate(e.target.value)}
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Jam</span>
            <input
              type="time"
              value={effectiveCustomTime}
              onChange={(e) => setCustomTime(e.target.value)}
              className="h-12 rounded-xl border border-input bg-background px-3 text-base"
            />
          </label>
        </div>
      )}

      <label htmlFor="followup-note" className="mt-5 block font-semibold">
        Catatan <span className="font-normal text-muted-foreground">(opsional)</span>
      </label>
      <input
        id="followup-note"
        value={note}
        maxLength={MAX_NOTE_LENGTH}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Contoh: Kirim brosur paket Turki"
        className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      />

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <Button size="xl" className="mt-5 w-full" disabled={pending || !dueAt} onClick={save}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? 'Menyimpan…' : 'Simpan jadwal'}
      </Button>
    </BottomSheet>
  )
}

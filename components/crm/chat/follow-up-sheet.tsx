'use client'

import { useState } from 'react'
import { CalendarDays, CalendarPlus, Check, Sunrise } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { Button } from '@/components/ui/button'
import { formatDateTimeShort, getMockNow, isoFromNow } from '@/lib/format'
import { useCrm } from '@/lib/store'
import type { Lead } from '@/lib/types'
import { cn } from '@/lib/utils'

type Pick = 'besok' | 'tiga' | 'custom'

export function FollowUpSheet({
  lead,
  open,
  onOpenChange,
}: {
  lead: Lead
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { scheduleFollowUp, completeFollowUp } = useCrm()
  const [pick, setPick] = useState<Pick>('besok')
  const [customDate, setCustomDate] = useState(isoFromNow(7, '09:00').slice(0, 10))
  const [customTime, setCustomTime] = useState('09:00')
  const [note, setNote] = useState('')

  const options: { id: Pick; label: string; detail: string; icon: typeof Sunrise }[] = [
    { id: 'besok', label: 'Besok pagi', detail: formatDateTimeShort(isoFromNow(1, '09:00'), getMockNow()), icon: Sunrise },
    { id: 'tiga', label: '3 hari lagi', detail: formatDateTimeShort(isoFromNow(3, '09:00'), getMockNow()), icon: CalendarPlus },
    { id: 'custom', label: 'Pilih tanggal', detail: 'Atur sendiri tanggal dan jam', icon: CalendarDays },
  ]

  const resolveIso = () => {
    if (pick === 'besok') return isoFromNow(1, '09:00')
    if (pick === 'tiga') return isoFromNow(3, '09:00')
    return `${customDate}T${customTime}:00+07:00`
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (o) setNote(lead.followUpNote ?? '')
        onOpenChange(o)
      }}
      title={lead.followUpAt ? 'Ubah jadwal follow-up' : 'Jadwalkan follow-up'}
      description="Pengingat akan muncul di tab Hari Ini."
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
              onChange={(e) => setCustomDate(e.target.value)}
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Jam</span>
            <input
              type="time"
              value={customTime}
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
        onChange={(e) => setNote(e.target.value)}
        placeholder="Contoh: Kirim brosur paket Turki"
        className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      />

      <Button
        size="xl"
        className="mt-5 w-full"
        disabled={pick === 'custom' && !customDate}
        onClick={() => {
          scheduleFollowUp(lead.id, resolveIso(), note.trim())
          onOpenChange(false)
        }}
      >
        Simpan jadwal
      </Button>
      {lead.followUpAt && (
        <Button
          size="xl"
          variant="ghost"
          className="mt-2 w-full"
          onClick={() => {
            completeFollowUp(lead.id)
            onOpenChange(false)
          }}
        >
          Tandai follow-up selesai
        </Button>
      )}
    </BottomSheet>
  )
}

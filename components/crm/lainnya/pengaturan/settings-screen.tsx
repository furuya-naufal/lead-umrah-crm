'use client'

import { useRef, useState } from 'react'
import { CheckCircle2, Loader2, Plus, X } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { ErrorState } from '@/components/crm/state-views'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DEFAULT_FOLLOWUP_TIME } from '@/lib/followups/jakarta'
import {
  addDay,
  formatDays,
  MAX_FOLLOWUP_DAYS,
  MAX_FOLLOWUP_DAY_VALUE,
  normalizeTime,
  planSettingsUpdate,
  removeDay,
  type FollowupSettings,
} from '@/lib/followups/settings'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { settingsActions } from './settings-actions'
import { useSettings } from './use-settings'

const DEFAULT_DAYS = [3, 5, 7]

const inputCls =
  'h-12 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40'

function SettingsForm({ initial, onSaved }: { initial: FollowupSettings; onSaved: () => Promise<void> }) {
  const [days, setDays] = useState<number[]>(() => [...initial.followup_days])
  const [dayInput, setDayInput] = useState('')
  const [dayError, setDayError] = useState<string | null>(null)
  const [time, setTime] = useState(initial.followup_time)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const guard = useRef(createInFlightGuard())

  const normalizedTime = normalizeTime(time)
  // Rencana yang sama dengan server → Simpan hanya aktif bila valid dan ada perubahan (daftar kosong = tidak valid).
  const plan = normalizedTime === null ? null : planSettingsUpdate(initial, { followup_days: days, followup_time: normalizedTime })
  const problem =
    plan && !plan.ok && plan.code !== 'no_change' ? plan.message : normalizedTime === null ? 'Isi jam pengingat.' : null
  const canSave = plan?.ok === true

  const tryAddDay = () => {
    const res = addDay(days, dayInput)
    if (!res.ok) {
      setDayError(res.message)
      return
    }
    setDays(res.days)
    setDayInput('')
    setDayError(null)
    setSaved(false)
  }

  const save = () => {
    if (!plan?.ok) return
    return guard.current.run(async () => {
      setPending(true)
      setError(null)
      setSaved(false)
      try {
        const res = await settingsActions.update(plan.patch)
        if (!res.ok) {
          setError(res.message)
          return
        }
        await onSaved()
        setSaved(true)
      } finally {
        setPending(false)
      }
    })
  }

  const usingDefault = formatDays(days) === formatDays(DEFAULT_DAYS) && normalizedTime === DEFAULT_FOLLOWUP_TIME

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <section className="rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Follow-up otomatis</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Setiap lead baru otomatis mendapat pengingat di hari-hari ini, dihitung dari Tanggal Masuk. Sistem hanya
          mengingatkan, tidak mengirim pesan.
        </p>

        <fieldset className="mt-4">
          <legend className="font-semibold">Hari ke-</legend>
          <p className="text-sm text-muted-foreground">
            Maks. {MAX_FOLLOWUP_DAYS} hari, angka 1–{MAX_FOLLOWUP_DAY_VALUE}. Ketuk × untuk menghapus.
          </p>
          <ul className="mt-2 flex flex-wrap gap-2" aria-label="Hari follow-up">
            {days.length === 0 && <li className="text-sm text-muted-foreground">Belum ada hari.</li>}
            {days.map((d) => (
              <li key={d} className="flex h-12 items-center rounded-full border-2 border-primary bg-primary-soft pl-4 font-semibold">
                Hari ke-{d}
                <button
                  type="button"
                  onClick={() => {
                    setDays((prev) => removeDay(prev, d))
                    setSaved(false)
                  }}
                  aria-label={`Hapus hari ke-${d}`}
                  className="ml-1 flex size-11 items-center justify-center rounded-full hover:bg-primary/15"
                >
                  <X className="size-5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <input
              id="set-day-new"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={2}
              placeholder="Contoh: 10"
              aria-label="Hari baru"
              aria-invalid={dayError !== null}
              aria-describedby={dayError ? 'set-day-err' : undefined}
              value={dayInput}
              onChange={(e) => {
                setDayInput(e.target.value)
                setDayError(null)
              }}
              onKeyDown={(e) => {
                // Enter = tambah hari (bukan simpan form)
                if (e.key === 'Enter') {
                  e.preventDefault()
                  tryAddDay()
                }
              }}
              className={`${inputCls} flex-1 ${dayError ? 'border-destructive' : ''}`}
            />
            <Button type="button" variant="outline" size="xl" onClick={tryAddDay}>
              <Plus aria-hidden />
              Tambah
            </Button>
          </div>
          {dayError && (
            <p id="set-day-err" role="alert" className="mt-1 text-sm font-medium text-destructive">
              {dayError}
            </p>
          )}
        </fieldset>

        <label htmlFor="set-time" className="mt-4 block font-semibold">
          Jam pengingat
        </label>
        <p className="text-sm text-muted-foreground">Waktu WIB. Dipakai juga oleh pilihan cepat "Besok" dan "3 hari lagi" saat menambah follow-up.</p>
        <input
          id="set-time"
          type="time"
          value={time}
          onChange={(e) => {
            setTime(e.target.value)
            setSaved(false)
          }}
          className={`${inputCls} mt-2`}
        />
      </section>

      <p className="rounded-xl bg-muted px-4 py-3 text-sm">
        Berlaku untuk <span className="font-semibold">lead baru</span>. Follow-up yang sudah terjadwal tidak berubah.
      </p>

      {problem && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {problem}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary-soft px-4 py-3 text-sm font-semibold">
          <CheckCircle2 className="size-5 shrink-0" aria-hidden />
          Tersimpan. Berlaku untuk lead baru.
        </p>
      )}

      <Button type="submit" size="xl" className="w-full" disabled={!canSave || pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? 'Menyimpan…' : 'Simpan pengaturan'}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="xl"
        className="w-full"
        disabled={pending || usingDefault}
        onClick={() => {
          setDays([...DEFAULT_DAYS])
          setDayInput('')
          setDayError(null)
          setTime(DEFAULT_FOLLOWUP_TIME)
          setSaved(false)
        }}
      >
        Kembalikan ke default (3, 5, 7 · 09:00)
      </Button>
    </form>
  )
}

export function SettingsScreen() {
  const { state, retry, reload } = useSettings()
  return (
    <>
      <AppTopBar title="Pengaturan follow-up" backHref="/lainnya" showSearch={false} />
      <main className="flex-1 px-4 py-4">
        {state.status === 'loading' && <Skeleton className="h-72 w-full rounded-2xl" />}
        {state.status === 'error' && <ErrorState onRetry={retry} />}
        {state.status === 'ready' && <SettingsForm initial={state.settings} onSaved={reload} />}
      </main>
    </>
  )
}

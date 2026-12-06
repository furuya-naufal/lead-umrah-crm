'use client'

import { useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { CategoryBadge } from '@/components/crm/badges'
import { Button } from '@/components/ui/button'
import type { Kategori } from '@/lib/types'
import { cn } from '@/lib/utils'

const OPTIONS: { kategori: Kategori; hint: string }[] = [
  { kategori: 'HOT', hint: 'Sudah serius, siap diproses' },
  { kategori: 'WARM', hint: 'Tertarik, data utama sudah lengkap' },
  { kategori: 'COLD', hint: 'Masih tanya-tanya, data belum lengkap' },
]

const QUICK_REASONS = ['Sudah transfer DP', 'Minta dihubungi lagi', 'Hanya tanya harga', 'Survei untuk keluarga']

// Tampilan saja: yang menyimpan adalah pemanggil (PATCH /api/leads/:id/category).
// Ubah manual → kategori_override = true (COLD/WARM otomatis berhenti untuk lead ini).
export function CategoryOverrideSheet({
  current,
  open,
  onOpenChange,
  onSave,
  pending = false,
  error,
}: {
  current: Kategori
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (kategori: Kategori, alasan: string) => void
  pending?: boolean
  error?: string | null
}) {
  const [selected, setSelected] = useState<Kategori>(current)
  const [reason, setReason] = useState('')

  // Sheet dibuka oleh induk (prop `open`) → reset setiap kali dibuka (perbaikan 5e).
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setSelected(current)
      setReason('')
    }
  }

  const canSave = !pending && selected !== current && reason.trim().length >= 3 && reason.trim().length <= 200

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Ubah kategori"
      description="Setelah diubah manual, kategori lead ini tidak lagi diubah otomatis oleh sistem. Sertakan alasannya."
    >
      <fieldset>
        <legend className="sr-only">Pilih kategori</legend>
        <div className="flex flex-col gap-2">
          {OPTIONS.map((opt) => {
            const active = selected === opt.kategori
            return (
              <label
                key={opt.kategori}
                className={cn(
                  'flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition-colors',
                  active ? 'border-primary bg-primary-soft' : 'border-border bg-card hover:bg-muted',
                )}
              >
                <input
                  type="radio"
                  name="kategori"
                  value={opt.kategori}
                  checked={active}
                  onChange={() => setSelected(opt.kategori)}
                  className="sr-only"
                />
                <CategoryBadge kategori={opt.kategori} size="md" />
                <span className="flex-1 text-sm text-muted-foreground">{opt.hint}</span>
                {opt.kategori === current && <span className="text-xs font-medium text-muted-foreground">sekarang</span>}
                {active && <Check className="size-5 text-primary" aria-hidden />}
              </label>
            )
          })}
        </div>
      </fieldset>

      <label htmlFor="override-reason" className="mt-5 block font-semibold">
        Alasan <span className="font-normal text-muted-foreground">(wajib)</span>
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {QUICK_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setReason(r)}
            className="h-10 rounded-full border bg-card px-3 text-sm hover:bg-muted"
          >
            {r}
          </button>
        ))}
      </div>
      <textarea
        id="override-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={2}
        maxLength={200}
        placeholder="Contoh: Sudah konfirmasi via telepon"
        className="mt-2 w-full resize-none rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      />

      <Button
        size="xl"
        className="mt-4 w-full"
        disabled={!canSave}
        onClick={() => onSave(selected, reason.trim())}
      >
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? 'Menyimpan…' : `Simpan kategori ${selected}`}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-center text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {selected === current && (
        <p className="mt-2 text-center text-sm text-muted-foreground">Pilih kategori yang berbeda untuk menyimpan.</p>
      )}
    </BottomSheet>
  )
}

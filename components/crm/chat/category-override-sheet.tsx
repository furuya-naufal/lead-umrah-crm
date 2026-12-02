'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { CategoryBadge } from '@/components/crm/badges'
import { Button } from '@/components/ui/button'
import { useCrm } from '@/lib/store'
import type { Kategori, Lead } from '@/lib/types'
import { cn } from '@/lib/utils'

const OPTIONS: { kategori: Kategori; hint: string }[] = [
  { kategori: 'HOT', hint: 'Sudah serius, siap diproses' },
  { kategori: 'WARM', hint: 'Tertarik, data utama sudah lengkap' },
  { kategori: 'COLD', hint: 'Masih tanya-tanya, data belum lengkap' },
]

const QUICK_REASONS = ['Sudah transfer DP', 'Minta dihubungi lagi', 'Hanya tanya harga', 'Survei untuk keluarga']

export function CategoryOverrideSheet({
  lead,
  open,
  onOpenChange,
}: {
  lead: Lead
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { overrideCategory } = useCrm()
  const [selected, setSelected] = useState<Kategori>(lead.kategori)
  const [reason, setReason] = useState('')

  const canSave = selected !== lead.kategori && reason.trim().length >= 3

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (o) {
          setSelected(lead.kategori)
          setReason('')
        }
        onOpenChange(o)
      }}
      title="Ubah kategori"
      description="Kategori otomatis bisa Anda ubah manual. Sertakan alasannya."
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
                {opt.kategori === lead.kategori && <span className="text-xs font-medium text-muted-foreground">sekarang</span>}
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
        placeholder="Contoh: Sudah konfirmasi via telepon"
        className="mt-2 w-full resize-none rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      />

      <Button
        size="xl"
        className="mt-4 w-full"
        disabled={!canSave}
        onClick={() => {
          overrideCategory(lead.id, selected, reason.trim())
          onOpenChange(false)
        }}
      >
        Simpan kategori {selected}
      </Button>
      {selected === lead.kategori && (
        <p className="mt-2 text-center text-sm text-muted-foreground">Pilih kategori yang berbeda untuk menyimpan.</p>
      )}
    </BottomSheet>
  )
}

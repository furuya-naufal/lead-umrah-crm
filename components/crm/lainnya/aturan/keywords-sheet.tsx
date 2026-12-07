'use client'

import { useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { Button } from '@/components/ui/button'
import { MAX_RULE_KEYWORDS } from '@/lib/categoryRules/planRule'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { parseKeywordInput } from '@/lib/templates/planTemplate'
import type { ActionResult } from './rule-actions'

// Ubah daftar kata kunci satu aturan. Dibuka oleh induk (prop `open`) → form di-reset setiap kali dibuka.
// Tombol terkunci sampai respons + muat ulang selesai (inFlightGuard).
export function KeywordsSheet({
  title,
  description,
  initial,
  open,
  onOpenChange,
  onSave,
  onSaved,
}: {
  title: string
  description: string
  initial: readonly string[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (keywords: string[]) => Promise<ActionResult>
  onSaved: () => Promise<void>
}) {
  // Sheet baru dipasang saat sudah terbuka (pembukaan pertama) → isi awal diambil di sini;
  // pembukaan berikutnya di-reset oleh blok `open` di bawah.
  const [text, setText] = useState(() => initial.join(', '))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef(createInFlightGuard())

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setText(initial.join(', '))
      setError(null)
    }
  }

  const parsed = parseKeywordInput(text)
  const dirty = parsed.join('\n') !== initial.join('\n')

  const save = () =>
    guard.current.run(async () => {
      setPending(true)
      setError(null)
      try {
        const res = await onSave(parsed)
        if (!res.ok) {
          setError(res.message)
          return
        }
        await onSaved()
        onOpenChange(false)
      } finally {
        setPending(false)
      }
    })

  return (
    <BottomSheet open={open} onOpenChange={(o) => !pending && onOpenChange(o)} title={title} description={description}>
      <label htmlFor="rule-keywords" className="block font-semibold">
        Kata kunci
      </label>
      <p className="text-sm text-muted-foreground">Pisahkan dengan koma. Boleh berupa frasa, misalnya: 1 kamar, kursi roda.</p>
      <textarea
        id="rule-keywords"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        className="mt-2 w-full rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      />
      <p className="mt-1 text-sm text-muted-foreground">
        {parsed.length} kata kunci (maks. {MAX_RULE_KEYWORDS})
      </p>

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <Button size="xl" className="mt-5 w-full" disabled={pending || !dirty} onClick={save}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? 'Menyimpan…' : 'Simpan kata kunci'}
      </Button>
      {!dirty && <p className="mt-2 text-center text-sm text-muted-foreground">Belum ada perubahan.</p>}
    </BottomSheet>
  )
}

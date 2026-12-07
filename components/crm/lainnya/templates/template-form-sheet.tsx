'use client'

import { useRef, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { Button } from '@/components/ui/button'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { MAX_JAWABAN, MAX_JUDUL, parseKeywordInput } from '@/lib/templates/planTemplate'
import { templateActions } from './template-actions'
import type { TemplateItem } from './use-templates'

const fieldClass =
  'mt-2 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40'

// Tambah / ubah / hapus template. Dibuka oleh induk (prop `open`) → form di-reset setiap kali dibuka.
// Tombol terkunci sampai respons + muat ulang selesai (inFlightGuard). Hapus = 2 langkah (konfirmasi).
export function TemplateFormSheet({
  template,
  open,
  onOpenChange,
  onSaved,
}: {
  /** null = template baru. */
  template: TemplateItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => Promise<void>
}) {
  const [judul, setJudul] = useState('')
  const [jawaban, setJawaban] = useState('')
  const [keywords, setKeywords] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef(createInFlightGuard())

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setJudul(template?.judul ?? '')
      setJawaban(template?.jawaban ?? '')
      setKeywords(template?.keywords.join(', ') ?? '')
      setConfirmDelete(false)
      setError(null)
    }
  }

  const keywordCount = parseKeywordInput(keywords).length

  const run = (task: () => Promise<{ ok: true } | { ok: false; message: string }>) =>
    guard.current.run(async () => {
      setPending(true)
      setError(null)
      try {
        const res = await task()
        if (!res.ok) {
          setError(res.message)
          setConfirmDelete(false)
          return
        }
        await onSaved()
        onOpenChange(false)
      } finally {
        setPending(false)
      }
    })

  const save = () => {
    const body = { judul, jawaban, keywords: parseKeywordInput(keywords) }
    return run(() => (template ? templateActions.update(template.id, body) : templateActions.create(body)))
  }
  const remove = () => template && run(() => templateActions.remove(template.id))

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => !pending && onOpenChange(o)}
      title={template ? 'Ubah template' : 'Tambah template'}
      description="Kata kunci dan jawaban Anda tulis sendiri. Sistem hanya menyarankan, Anda yang menekan Kirim."
    >
      <label htmlFor="tpl-judul" className="block font-semibold">
        Judul
      </label>
      <input
        id="tpl-judul"
        value={judul}
        maxLength={MAX_JUDUL}
        onChange={(e) => setJudul(e.target.value)}
        placeholder="Contoh: Harga paket"
        className={`${fieldClass} h-12`}
      />

      <label htmlFor="tpl-keywords" className="mt-4 block font-semibold">
        Kata kunci
      </label>
      <p className="text-sm text-muted-foreground">Pisahkan dengan koma. Contoh: harga, berapa biaya, tarif</p>
      <textarea
        id="tpl-keywords"
        value={keywords}
        onChange={(e) => setKeywords(e.target.value)}
        rows={2}
        placeholder="harga, berapa biaya, tarif"
        className={`${fieldClass} py-3`}
      />
      <p className="mt-1 text-sm text-muted-foreground">{keywordCount} kata kunci</p>

      <label htmlFor="tpl-jawaban" className="mt-4 block font-semibold">
        Jawaban
      </label>
      <p className="text-sm text-muted-foreground">
        Boleh memakai <span className="font-mono">{'{nama}'}</span> dan <span className="font-mono">{'{paket}'}</span>, otomatis terisi saat dipilih.
      </p>
      <textarea
        id="tpl-jawaban"
        value={jawaban}
        maxLength={MAX_JAWABAN}
        onChange={(e) => setJawaban(e.target.value)}
        rows={6}
        placeholder="Halo {nama}, untuk paket {paket} ..."
        className={`${fieldClass} py-3`}
      />

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <Button size="xl" className="mt-5 w-full" disabled={pending} onClick={save}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? 'Menyimpan…' : 'Simpan template'}
      </Button>

      {template &&
        (confirmDelete ? (
          <div className="mt-3 rounded-xl border border-destructive/40 p-3">
            <p className="text-sm">Hapus template ini? Tidak bisa dibatalkan. Pesan lama tetap aman.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="xl" variant="outline" disabled={pending} onClick={() => setConfirmDelete(false)}>
                Batal
              </Button>
              <Button size="xl" variant="destructive" disabled={pending} onClick={remove}>
                Ya, hapus
              </Button>
            </div>
          </div>
        ) : (
          <Button size="xl" variant="destructive" className="mt-3 w-full" disabled={pending} onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden />
            Hapus template
          </Button>
        ))}
    </BottomSheet>
  )
}

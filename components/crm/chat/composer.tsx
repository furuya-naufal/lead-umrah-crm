'use client'

import { useEffect, useRef } from 'react'
import { Clock, ExternalLink, Loader2, SendHorizontal, X } from 'lucide-react'

export function Composer({
  value,
  templateId,
  onChange,
  onSubmit,
  sending = false,
  error,
  outsideWindowHref,
}: {
  value: string
  templateId?: string
  onChange: (value: string) => void
  /** Hanya dipanggil saat agen menekan Kirim (aturan 1). Enter = baris baru, bukan kirim. */
  onSubmit: (text: string) => void
  sending?: boolean
  error?: string | null
  /**
   * Diisi (tautan wa.me) jika sudah lewat 24 jam sejak pesan terakhir calon jamaah:
   * tombol Kirim diganti "Buka di WhatsApp" (teks draf ikut terbawa).
   */
  outsideWindowHref?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [value])

  useEffect(() => {
    if (templateId) ref.current?.focus()
  }, [templateId])

  const send = () => {
    const text = value.trim()
    if (!text || sending || outsideWindowHref) return
    onSubmit(text)
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
      className="border-t bg-card px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      {outsideWindowHref && (
        <p className="mb-2 flex gap-2 rounded-xl bg-warm px-3 py-2 text-sm text-warm-foreground">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Sudah lewat 24 jam sejak pesan terakhir calon jamaah. WhatsApp Business hanya mengizinkan balasan bebas
            dalam 24 jam, jadi balas dari WhatsApp Anda sendiri.
          </span>
        </p>
      )}
      {error && (
        <p role="alert" className="mb-1.5 px-1 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {templateId && (
        <p className="mb-1.5 flex items-center justify-between px-1 text-xs text-muted-foreground">
          <span>Dari Saran Balasan. Periksa dulu sebelum dikirim.</span>
          <button
            type="button"
            onClick={() => onChange('')}
            className="-mr-1 flex h-8 items-center gap-1 rounded-md px-2 font-semibold text-foreground hover:bg-muted"
          >
            <X className="size-3.5" aria-hidden />
            Hapus
          </button>
        </p>
      )}
      <div className="flex items-end gap-2">
        <label htmlFor="composer" className="sr-only">
          Tulis balasan
        </label>
        <textarea
          id="composer"
          ref={ref}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Tulis balasan..."
          className="min-h-12 flex-1 resize-none rounded-2xl border border-input bg-background px-4 py-3 text-base leading-snug outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        />
        {outsideWindowHref ? (
          <a
            href={outsideWindowHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <ExternalLink className="size-5" aria-hidden />
            Buka di WhatsApp
          </a>
        ) : (
          <button
            type="submit"
            disabled={sending || !value.trim()}
            className="flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground transition-opacity hover:bg-primary/90 disabled:opacity-40"
          >
            {sending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <SendHorizontal className="size-5" aria-hidden />}
            {sending ? 'Mengirim…' : 'Kirim'}
          </button>
        )}
      </div>
    </form>
  )
}

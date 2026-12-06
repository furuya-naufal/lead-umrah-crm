'use client'

import { useEffect, useRef } from 'react'
import { SendHorizontal, X } from 'lucide-react'

export function Composer({
  value,
  templateId,
  disabledReason,
  onChange,
  onSubmit,
}: {
  value: string
  templateId?: string
  /** Diisi → kotak ketik & tombol Kirim nonaktif, alasannya ditampilkan. */
  disabledReason?: string
  onChange: (value: string) => void
  /** Hanya dipanggil saat agen menekan Kirim (aturan 1). */
  onSubmit?: (text: string) => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const disabled = Boolean(disabledReason) || !onSubmit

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
    if (!text || disabled) return
    onSubmit?.(text)
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
      className="border-t bg-card px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      {disabledReason && <p className="mb-1.5 px-1 text-xs text-muted-foreground">{disabledReason}</p>}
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
          disabled={disabled}
          placeholder="Tulis balasan..."
          className="min-h-12 flex-1 resize-none rounded-2xl border border-input bg-background px-4 py-3 text-base leading-snug outline-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled || !value.trim()}
          className="flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground transition-opacity hover:bg-primary/90 disabled:opacity-40"
        >
          <SendHorizontal className="size-5" aria-hidden />
          Kirim
        </button>
      </div>
    </form>
  )
}

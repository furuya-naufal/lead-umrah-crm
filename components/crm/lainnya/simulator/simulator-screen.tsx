'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { FlaskConical, ImageIcon, Loader2, MessageSquareText, Mic, Shuffle } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { Button } from '@/components/ui/button'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import {
  buildSimulatorBody,
  MAX_SIM_NAME,
  MAX_SIM_TEXT,
  randomDummyPhone,
  SAMPLE_MESSAGES,
  type SimulatorTipe,
} from '@/lib/simulator'
import { cn } from '@/lib/utils'

const inputCls =
  'h-12 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40'

const TIPE_OPTIONS: { id: SimulatorTipe; label: string; icon: typeof Mic }[] = [
  { id: 'text', label: 'Teks', icon: MessageSquareText },
  { id: 'audio', label: 'Voice note', icon: Mic },
  { id: 'image', label: 'Gambar', icon: ImageIcon },
]

type Sent = { leadId: string; isNewLead: boolean; tipe: SimulatorTipe }

// Simulator (Sesi 9d) — khusus peneliti. Memanggil POST /api/simulator/inbound (jalur processInbound yang
// sama dengan webhook asli). Tidak ada pesan WhatsApp asli yang dikirim.
export function SimulatorScreen() {
  const [noTelp, setNoTelp] = useState('')
  const [nama, setNama] = useState('')
  const [tipe, setTipe] = useState<SimulatorTipe>('text')
  const [teks, setTeks] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<{ field: 'no_telp' | 'teks' | 'server'; message: string } | null>(null)
  const [sent, setSent] = useState<Sent | null>(null)
  const guard = useRef(createInFlightGuard())

  const send = () => {
    const built = buildSimulatorBody({ no_telp: noTelp, nama, tipe, teks })
    if (!built.ok) {
      setError({ field: built.field, message: built.message })
      setSent(null)
      return
    }
    void guard.current.run(async () => {
      setPending(true)
      setError(null)
      setSent(null)
      try {
        const res = await fetch('/api/simulator/inbound', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(built.body),
        })
        const data = (await res.json().catch(() => null)) as {
          lead_id?: string
          is_new_lead?: boolean
          error?: { message?: string }
        } | null
        if (res.ok && data?.lead_id) {
          setSent({ leadId: data.lead_id, isNewLead: data.is_new_lead === true, tipe })
          setTeks('') // nomor & nama dipertahankan untuk pesan lanjutan dari orang yang sama
          return
        }
        setError({ field: 'server', message: data?.error?.message ?? 'Gagal mengirim pesan simulasi. Coba lagi.' })
      } catch {
        setError({ field: 'server', message: 'Gagal mengirim. Periksa internet Anda, lalu coba lagi.' })
      } finally {
        setPending(false)
      }
    })
  }

  return (
    <>
      <AppTopBar title="Simulator (untuk peneliti)" backHref="/lainnya" showSearch={false} />
      <main className="flex-1 space-y-4 px-4 py-4">
        <section className="flex gap-3 rounded-2xl border border-warm-border bg-warm/40 p-4 text-sm">
          <FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            <span className="font-semibold">Khusus peneliti.</span> Halaman ini membuat pesan seolah-olah masuk dari calon
            jamaah, memakai jalur yang sama dengan WhatsApp asli. Tidak ada pesan WhatsApp sungguhan yang dikirim.
          </p>
        </section>

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <div>
            <label htmlFor="s-telp" className="mb-1.5 block text-sm font-semibold">
              Nomor pengirim (calon jamaah)
            </label>
            <div className="flex gap-2">
              <input
                id="s-telp"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="0812 0000 0123"
                aria-invalid={error?.field === 'no_telp'}
                className={cn(inputCls, error?.field === 'no_telp' && 'border-destructive')}
                value={noTelp}
                onChange={(e) => setNoTelp(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                size="icon-xl"
                aria-label="Buat nomor dummy baru"
                title="Nomor dummy baru"
                onClick={() => setNoTelp(randomDummyPhone())}
              >
                <Shuffle aria-hidden />
              </Button>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Nomor baru membuat lead baru. Nomor yang sama menambah pesan ke lead yang sudah ada.
            </p>
            {error?.field === 'no_telp' && <p className="mt-1 text-sm text-destructive">{error.message}</p>}
          </div>

          <div>
            <label htmlFor="s-nama" className="mb-1.5 block text-sm font-semibold">
              Nama profil WhatsApp <span className="font-normal text-muted-foreground">(opsional)</span>
            </label>
            <input
              id="s-nama"
              className={inputCls}
              maxLength={MAX_SIM_NAME}
              placeholder="Contoh: Bu Rina"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
            />
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Jenis pesan</legend>
            <div className="grid grid-cols-3 gap-2">
              {TIPE_OPTIONS.map((opt) => {
                const on = tipe === opt.id
                const Icon = opt.icon
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setTipe(opt.id)}
                    className={cn(
                      'flex h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 text-sm font-semibold transition-colors',
                      on ? 'border-primary bg-primary-soft text-accent-foreground' : 'border-border bg-card hover:bg-muted',
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </fieldset>

          {tipe === 'audio' ? (
            <p className="rounded-xl bg-muted px-4 py-3 text-sm">
              Voice note tidak punya teks. Di chat akan tampil sebagai bubble voice note, dan tidak diproses rule engine.
            </p>
          ) : (
            <div>
              <label htmlFor="s-teks" className="mb-1.5 block text-sm font-semibold">
                {tipe === 'image' ? 'Keterangan gambar (opsional)' : 'Isi pesan'}
              </label>
              {tipe === 'text' && (
                <div className="mb-2 flex flex-wrap gap-2" aria-label="Contoh pesan">
                  {SAMPLE_MESSAGES.map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => setTeks(m.teks)}
                      className="h-10 rounded-full border bg-card px-3 text-sm hover:bg-muted"
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
              <textarea
                id="s-teks"
                rows={4}
                maxLength={MAX_SIM_TEXT}
                aria-invalid={error?.field === 'teks'}
                placeholder={tipe === 'image' ? 'Biasanya kosong. Gambar tampil sebagai [Gambar].' : 'Ketik pesan dari calon jamaah…'}
                className={cn(
                  'w-full resize-none rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40',
                  error?.field === 'teks' && 'border-destructive',
                )}
                value={teks}
                onChange={(e) => setTeks(e.target.value)}
              />
              {error?.field === 'teks' && <p className="mt-1 text-sm text-destructive">{error.message}</p>}
            </div>
          )}

          {error?.field === 'server' && (
            <p role="alert" className="text-center text-sm font-medium text-destructive">
              {error.message}
            </p>
          )}

          <Button type="submit" size="xl" className="w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {pending ? 'Mengirim…' : 'Kirim sebagai pesan masuk'}
          </Button>
        </form>

        {sent && (
          <section role="status" className="rounded-2xl border border-primary/40 bg-primary-soft p-4">
            <p className="font-semibold">
              {sent.isNewLead ? 'Pesan masuk. Lead baru dibuat.' : 'Pesan masuk ke lead yang sudah ada.'}
            </p>
            <Link
              href={`/chat/${sent.leadId}`}
              className="mt-3 flex h-12 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground"
            >
              Buka chat
            </Link>
          </section>
        )}
      </main>
    </>
  )
}

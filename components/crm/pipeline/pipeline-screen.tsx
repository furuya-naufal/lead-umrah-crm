'use client'

import { useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { Columns3 } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { leadActions } from '@/components/crm/chat/lead-actions'
import { StageSheet } from '@/components/crm/chat/stage-sheet'
import { EmptyState, ErrorState } from '@/components/crm/state-views'
import { Skeleton } from '@/components/ui/skeleton'
import { displayName } from '@/lib/format'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { planDrop, type PipelineCard } from '@/lib/pipeline'
import { STAGES } from '@/lib/stages'
import type { Tahap } from '@/lib/types'
import { PipelineCardBody } from './pipeline-card'
import { PipelineColumn } from './pipeline-column'
import { StageFunnel } from './stage-funnel'
import { usePipeline } from './use-pipeline'

const ORDER = STAGES.map((s) => s.tahap)

export function PipelineScreen() {
  const { state, retry, reload } = usePipeline()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [movingId, setMovingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')
  const guard = useRef(createInFlightGuard())

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  )

  const board = state.status === 'ready' ? state.board : null
  const allCards = board ? ORDER.flatMap((t) => board.columns[t]) : []
  const find = (id: string | null) => (id ? allCards.find((c) => c.id === id) : undefined)
  const activeLead = find(activeId)
  const movingLead = find(movingId)

  /** Kirim ke server, TUNGGU, lalu muat ulang. Kartu tidak pindah sebelum data server kembali. */
  async function move(card: PipelineCard, to: Tahap) {
    const result = await guard.current.run(async () => {
      setError(null)
      setBusyId(card.id)
      try {
        const res = await leadActions.setStage(card.id, to)
        await reload() // gagal pun (mis. 409) layar dimuat ulang → sesuai data terbaru
        return res
      } finally {
        setBusyId(null)
      }
    })
    if (!result.ran) return // tap kedua saat aksi masih berjalan → diabaikan
    if (result.value.ok) {
      setMovingId(null)
      setAnnounce(`${displayName(card)} dipindah ke ${to}`)
    } else {
      setError(result.value.message)
    }
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveId(null)
    const card = find(String(e.active.id))
    if (!card) return
    const plan = planDrop(card.tahap, e.over?.id ?? null)
    if (plan.kind === 'move') void move(card, plan.to)
  }

  const sheetOpen = !!movingLead

  return (
    <>
      <AppTopBar title="Pipeline" subtitle={board ? `${board.total} calon jamaah` : undefined} />

      <main className="flex min-w-0 flex-1 flex-col pb-24">
        {state.status === 'loading' && <PipelineSkeleton />}
        {state.status === 'error' && <ErrorState onRetry={retry} />}
        {board && board.total === 0 && (
          <EmptyState
            icon={Columns3}
            title="Belum ada calon jamaah"
            description="Lead muncul di sini otomatis saat ada chat WhatsApp masuk."
          />
        )}

        {board && board.total > 0 && (
          <>
            {error && !sheetOpen && (
              <p role="alert" className="mx-4 mt-4 rounded-xl border border-destructive/40 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <div className="px-4 pt-4">
              <StageFunnel counts={board.counts} order={ORDER} />
            </div>

            <p className="px-4 pb-2 pt-5 text-sm text-muted-foreground">
              Geser ke samping untuk melihat semua tahap. Tahan tombol <span className="font-semibold">Seret</span> lalu
              lepaskan di kolom tujuan, atau ketuk <span className="font-semibold">Pindah</span>.
            </p>

            <DndContext
              sensors={sensors}
              onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setActiveId(null)}
              accessibility={{
                announcements: {
                  onDragStart: () => 'Kartu diangkat. Gunakan panah untuk memilih kolom.',
                  onDragOver: ({ over }) => (over ? `Di atas kolom ${over.id}` : 'Tidak di atas kolom'),
                  onDragEnd: ({ over }) => (over ? `Dilepas di ${over.id}` : 'Dibatalkan'),
                  onDragCancel: () => 'Dibatalkan',
                },
              }}
            >
              <div
                role="region"
                aria-label="Papan pipeline"
                tabIndex={0}
                className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-4"
              >
                {STAGES.map((s) => (
                  <PipelineColumn
                    key={s.tahap}
                    tahap={s.tahap}
                    hint={s.hint}
                    leads={board.columns[s.tahap]}
                    busyId={busyId}
                    onMove={(card) => {
                      setError(null)
                      setMovingId(card.id)
                    }}
                  />
                ))}
                <span className="w-1 shrink-0" aria-hidden />
              </div>
              <DragOverlay dropAnimation={null}>
                {activeLead ? (
                  <div className="w-[256px]">
                    <PipelineCardBody lead={activeLead} dragging />
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </>
        )}

        <p aria-live="polite" className="sr-only">
          {announce}
        </p>
      </main>

      {/* movingLead hilang dari papan (mis. data berubah) → sheet ikut tertutup. */}
      {movingLead && (
        <StageSheet
          current={movingLead.tahap}
          open
          onOpenChange={(o) => {
            if (!o && !guard.current.busy) setMovingId(null)
          }}
          onPick={(tahap) => void move(movingLead, tahap)}
          pending={busyId === movingLead.id}
          error={error}
        />
      )}
    </>
  )
}

function PipelineSkeleton() {
  return (
    <div aria-busy aria-label="Memuat pipeline" className="space-y-4 px-4 pt-4">
      <Skeleton className="h-48 w-full rounded-xl" />
      <div className="flex gap-3 overflow-hidden">
        {[0, 1].map((i) => (
          <div key={i} className="w-[272px] shrink-0 space-y-3 rounded-xl bg-muted/70 p-2">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  )
}

'use client'

import { useState } from 'react'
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
import { AppTopBar } from '@/components/crm/app-top-bar'
import { StageSheet } from '@/components/crm/chat/stage-sheet'
import { displayName } from '@/lib/format'
import { STAGES } from '@/lib/stages'
import { useCrm } from '@/lib/store'
import type { Lead, Tahap } from '@/lib/types'
import { PipelineCardBody } from './pipeline-card'
import { PipelineColumn } from './pipeline-column'
import { StageFunnel } from './stage-funnel'

const ORDER = STAGES.map((s) => s.tahap)

export function PipelineScreen() {
  const { leads, setStage } = useCrm()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [moving, setMoving] = useState<Lead | null>(null)
  const [announce, setAnnounce] = useState('')

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  )

  const byStage = Object.fromEntries(ORDER.map((t) => [t, [] as Lead[]])) as Record<Tahap, Lead[]>
  for (const lead of [...leads].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))) {
    byStage[lead.tahap].push(lead)
  }
  const counts = Object.fromEntries(ORDER.map((t) => [t, byStage[t].length])) as Record<Tahap, number>
  const activeLead = activeId ? leads.find((l) => l.id === activeId) : undefined
  const movingLead = moving ? (leads.find((l) => l.id === moving.id) ?? moving) : null

  function handleDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id))
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveId(null)
    const lead = leads.find((l) => l.id === e.active.id)
    const target = e.over?.id as Tahap | undefined
    if (!lead || !target || target === lead.tahap) return
    setStage(lead.id, target)
    setAnnounce(`${displayName(lead)} dipindah ke ${target}`)
  }

  return (
    <>
      <AppTopBar title="Pipeline" subtitle={`${leads.length} calon jamaah`} />

      <main className="flex min-w-0 flex-1 flex-col pb-24">
        <div className="px-4 pt-4">
          <StageFunnel counts={counts} order={ORDER} />
        </div>

        <p className="px-4 pb-2 pt-5 text-sm text-muted-foreground">
          Geser ke samping untuk melihat semua tahap. Tahan tombol <span className="font-semibold">Seret</span> lalu
          lepaskan di kolom tujuan, atau ketuk <span className="font-semibold">Pindah</span>.
        </p>

        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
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
              <PipelineColumn key={s.tahap} tahap={s.tahap} hint={s.hint} leads={byStage[s.tahap]} onMove={setMoving} />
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

        <p aria-live="polite" className="sr-only">
          {announce}
        </p>
      </main>

      {movingLead && (
        <StageSheet
          current={movingLead.tahap}
          open={!!moving}
          onOpenChange={(o) => !o && setMoving(null)}
          onPick={(tahap) => {
            setStage(movingLead.id, tahap)
            setMoving(null)
          }}
        />
      )}
    </>
  )
}

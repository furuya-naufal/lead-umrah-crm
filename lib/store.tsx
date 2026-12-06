'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import {
  activities as initialActivities,
  categoryRules as initialRules,
  faqTemplates as initialTemplates,
  leads as initialLeads,
  messages as initialMessages,
} from './mock-data'
import { applyExtraction, computeCategory, extractFields, type ExtractedFields } from './categorize'
import { formatDateTimeShort, getMockNow, nowIso } from './format'
import { matchTemplates, type TemplateMatch } from './smart-reply'
import type {
  Activity,
  ActivityType,
  CategoryRule,
  FaqTemplate,
  Kategori,
  Lead,
  LeadField,
  Message,
  Tahap,
} from './types'

export interface SimulationResult {
  lead: Lead
  isNewLead: boolean
  extracted: ExtractedFields
  filled: LeadField[]
  kategoriBefore: Kategori
  kategoriAfter: Kategori
  reasons: string[]
  overrideKept: boolean
  matches: TemplateMatch[]
}

interface CrmState {
  leads: Lead[]
  messages: Message[]
  templates: FaqTemplate[]
  rules: CategoryRule[]
  activities: Activity[]
}

interface CrmActions {
  sendMessage: (leadId: string, text: string, templateId?: string) => void
  markRead: (leadId: string) => void
  setStage: (leadId: string, tahap: Tahap) => void
  overrideCategory: (leadId: string, kategori: Kategori, reason: string) => void
  updateLead: (leadId: string, patch: Partial<Lead>, touched: LeadField[]) => void
  scheduleFollowUp: (leadId: string, iso: string, note: string) => void
  completeFollowUp: (leadId: string) => void
  upsertTemplate: (template: FaqTemplate) => void
  deleteTemplate: (id: string) => void
  recordTemplateUse: (id: string) => void
  updateRule: (id: string, patch: Partial<CategoryRule>) => void
  addRule: (rule: CategoryRule) => void
  deleteRule: (id: string) => void
  simulateIncoming: (input: { leadId?: string; noTelp?: string; text: string }) => SimulationResult
}

const CrmContext = createContext<(CrmState & CrmActions) | null>(null)

let idCounter = 0
function newId(prefix: string) {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`
}

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CrmState>({
    leads: initialLeads,
    messages: initialMessages,
    templates: initialTemplates,
    rules: initialRules,
    activities: initialActivities,
  })

  const log = useCallback(
    (leadId: string, type: ActivityType, description: string): Activity => ({
      id: newId('a'),
      leadId,
      type,
      description,
      createdAt: nowIso(),
    }),
    [],
  )

  const sendMessage = useCallback<CrmActions['sendMessage']>(
    (leadId, text, templateId) => {
      const message: Message = {
        id: newId('m'),
        leadId,
        direction: 'out',
        text,
        createdAt: nowIso(),
        status: 'sent',
      }
      setState((s) => ({
        ...s,
        messages: [...s.messages, message],
        leads: s.leads.map((l) =>
          l.id === leadId
            ? {
                ...l,
                lastMessage: text,
                lastMessageAt: message.createdAt,
                lastMessageDirection: 'out',
                unreadCount: 0,
                tahap: l.tahap === 'Baru' ? 'Dihubungi' : l.tahap,
              }
            : l,
        ),
        templates: templateId
          ? s.templates.map((t) =>
              t.id === templateId ? { ...t, usageCount: t.usageCount + 1 } : t,
            )
          : s.templates,
        activities: [
          ...s.activities,
          log(leadId, 'pesan_keluar', templateId ? 'Balasan dikirim (dari Saran Balasan)' : 'Balasan dikirim'),
        ],
      }))
      setTimeout(() => {
        setState((s) => ({
          ...s,
          messages: s.messages.map((m) =>
            m.id === message.id ? { ...m, status: 'delivered' } : m,
          ),
        }))
      }, 1200)
    },
    [log],
  )

  const markRead = useCallback<CrmActions['markRead']>((leadId) => {
    setState((s) =>
      s.leads.some((l) => l.id === leadId && l.unreadCount > 0)
        ? { ...s, leads: s.leads.map((l) => (l.id === leadId ? { ...l, unreadCount: 0 } : l)) }
        : s,
    )
  }, [])

  const setStage = useCallback<CrmActions['setStage']>(
    (leadId, tahap) => {
      setState((s) => {
        const lead = s.leads.find((l) => l.id === leadId)
        if (!lead || lead.tahap === tahap) return s
        return {
          ...s,
          leads: s.leads.map((l) => (l.id === leadId ? { ...l, tahap } : l)),
          activities: [...s.activities, log(leadId, 'tahap', `Tahap diubah: ${lead.tahap} → ${tahap}`)],
        }
      })
    },
    [log],
  )

  const overrideCategory = useCallback<CrmActions['overrideCategory']>(
    (leadId, kategori, reason) => {
      setState((s) => {
        const lead = s.leads.find((l) => l.id === leadId)
        if (!lead) return s
        return {
          ...s,
          leads: s.leads.map((l) =>
            l.id === leadId
              ? { ...l, kategori, kategoriOverride: true, kategoriOverrideReason: reason }
              : l,
          ),
          activities: [
            ...s.activities,
            log(leadId, 'kategori', `Kategori diubah manual ${lead.kategori} → ${kategori}: "${reason}"`),
          ],
        }
      })
    },
    [log],
  )

  const updateLead = useCallback<CrmActions['updateLead']>(
    (leadId, patch, touched) => {
      setState((s) => ({
        ...s,
        leads: s.leads.map((l) =>
          l.id === leadId
            ? { ...l, ...patch, autoFields: l.autoFields.filter((f) => !touched.includes(f)) }
            : l,
        ),
      }))
    },
    [],
  )

  const scheduleFollowUp = useCallback<CrmActions['scheduleFollowUp']>(
    (leadId, iso, note) => {
      setState((s) => ({
        ...s,
        leads: s.leads.map((l) =>
          l.id === leadId ? { ...l, followUpAt: iso, followUpNote: note || l.followUpNote } : l,
        ),
        activities: [
          ...s.activities,
          log(leadId, 'follow_up', `Follow-up dijadwalkan ${formatDateTimeShort(iso, getMockNow())}${note ? ` · ${note}` : ''}`),
        ],
      }))
    },
    [log],
  )

  const completeFollowUp = useCallback<CrmActions['completeFollowUp']>(
    (leadId) => {
      setState((s) => ({
        ...s,
        leads: s.leads.map((l) =>
          l.id === leadId ? { ...l, followUpAt: null, followUpNote: undefined } : l,
        ),
        activities: [...s.activities, log(leadId, 'follow_up', 'Follow-up ditandai selesai')],
      }))
    },
    [log],
  )

  const upsertTemplate = useCallback<CrmActions['upsertTemplate']>((template) => {
    setState((s) => ({
      ...s,
      templates: s.templates.some((t) => t.id === template.id)
        ? s.templates.map((t) => (t.id === template.id ? template : t))
        : [template, ...s.templates],
    }))
  }, [])

  const deleteTemplate = useCallback<CrmActions['deleteTemplate']>((id) => {
    setState((s) => ({ ...s, templates: s.templates.filter((t) => t.id !== id) }))
  }, [])

  const recordTemplateUse = useCallback<CrmActions['recordTemplateUse']>((id) => {
    setState((s) => ({
      ...s,
      templates: s.templates.map((t) => (t.id === id ? { ...t, usageCount: t.usageCount + 1 } : t)),
    }))
  }, [])

  const updateRule = useCallback<CrmActions['updateRule']>((id, patch) => {
    setState((s) => ({ ...s, rules: s.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
  }, [])

  const addRule = useCallback<CrmActions['addRule']>((rule) => {
    setState((s) => ({ ...s, rules: [...s.rules, rule] }))
  }, [])

  const deleteRule = useCallback<CrmActions['deleteRule']>((id) => {
    setState((s) => ({ ...s, rules: s.rules.filter((r) => r.id !== id) }))
  }, [])

  const simulateIncoming = useCallback<CrmActions['simulateIncoming']>(
    ({ leadId, noTelp, text }) => {
      const createdAt = nowIso()
      const existing = leadId ? state.leads.find((l) => l.id === leadId) : undefined
      const baseLead: Lead =
        existing ??
        ({
          id: newId('l'),
          nama: '',
          noTelp: noTelp ?? '62800000000',
          tanggalMasuk: createdAt,
          jenisPaket: null,
          jumlahPax: null,
          daerah: '',
          sumber: 'Meta Ads',
          kategori: 'COLD',
          kategoriOverride: false,
          prioritas: [],
          keterangan: '',
          tahap: 'Baru',
          followUpAt: null,
          lastMessage: text,
          lastMessageAt: createdAt,
          lastMessageDirection: 'in',
          unreadCount: 0,
          autoFields: [],
        } satisfies Lead)

      const extracted = extractFields(text)
      const { patch, filled } = applyExtraction(baseLead, extracted)
      const merged: Lead = { ...baseLead, ...patch }
      const { kategori, reasons } = computeCategory(
        merged,
        text,
        state.rules,
        extracted.requestKhusus.length > 0,
      )
      const overrideKept = baseLead.kategoriOverride
      const finalKategori = overrideKept ? baseLead.kategori : kategori

      const updated: Lead = {
        ...merged,
        kategori: finalKategori,
        autoFields: Array.from(new Set([...baseLead.autoFields, ...filled])),
        lastMessage: text,
        lastMessageAt: createdAt,
        lastMessageDirection: 'in',
        unreadCount: baseLead.unreadCount + 1,
      }

      const message: Message = {
        id: newId('m'),
        leadId: updated.id,
        direction: 'in',
        text,
        createdAt,
        status: 'read',
      }

      const newActivities: Activity[] = []
      if (!existing) newActivities.push(log(updated.id, 'lead_masuk', 'Lead baru masuk (Mode Demo)'))
      newActivities.push(log(updated.id, 'pesan_masuk', 'Pesan masuk dari calon jamaah'))
      if (filled.length) newActivities.push(log(updated.id, 'data', `Data diisi otomatis: ${filled.join(', ')}`))
      if (finalKategori !== baseLead.kategori) {
        newActivities.push(log(updated.id, 'kategori', `Kategori naik otomatis ${baseLead.kategori} → ${finalKategori}`))
      }

      setState((s) => ({
        ...s,
        leads: existing ? s.leads.map((l) => (l.id === updated.id ? updated : l)) : [updated, ...s.leads],
        messages: [...s.messages, message],
        activities: [...s.activities, ...newActivities],
      }))

      return {
        lead: updated,
        isNewLead: !existing,
        extracted,
        filled,
        kategoriBefore: baseLead.kategori,
        kategoriAfter: finalKategori,
        reasons,
        overrideKept,
        matches: matchTemplates(text, state.templates),
      }
    },
    [state.leads, state.rules, state.templates, log],
  )

  const value = useMemo(
    () => ({
      ...state,
      sendMessage,
      markRead,
      setStage,
      overrideCategory,
      updateLead,
      scheduleFollowUp,
      completeFollowUp,
      upsertTemplate,
      deleteTemplate,
      recordTemplateUse,
      updateRule,
      addRule,
      deleteRule,
      simulateIncoming,
    }),
    [
      state,
      sendMessage,
      markRead,
      setStage,
      overrideCategory,
      updateLead,
      scheduleFollowUp,
      completeFollowUp,
      upsertTemplate,
      deleteTemplate,
      recordTemplateUse,
      updateRule,
      addRule,
      deleteRule,
      simulateIncoming,
    ],
  )

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>
}

export function useCrm() {
  const ctx = useContext(CrmContext)
  if (!ctx) throw new Error('useCrm must be used within CrmProvider')
  return ctx
}

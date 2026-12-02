import type { FaqTemplate, Lead } from './types'

export interface TemplateMatch {
  template: FaqTemplate
  matchedKeywords: string[]
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function findKeywords(text: string, keywords: string[]): string[] {
  const lower = text.toLowerCase()
  return keywords.filter((kw) => {
    const k = kw.trim().toLowerCase()
    if (!k) return false
    return new RegExp(`(^|[^a-z0-9])${escapeRegExp(k)}([^a-z0-9]|$)`, 'i').test(lower)
  })
}

export function matchTemplates(
  text: string,
  templates: FaqTemplate[],
  limit = 3,
): TemplateMatch[] {
  if (!text.trim()) return []
  return templates
    .map((template) => ({
      template,
      matchedKeywords: findKeywords(text, template.keywords),
    }))
    .filter((m) => m.matchedKeywords.length > 0)
    .sort(
      (a, b) =>
        b.matchedKeywords.length - a.matchedKeywords.length ||
        b.template.usageCount - a.template.usageCount,
    )
    .slice(0, limit)
}

export function fillTemplate(
  jawaban: string,
  lead: Pick<Lead, 'nama' | 'jenisPaket'> | null,
): string {
  const nama = lead?.nama.trim() || 'Bapak/Ibu'
  const paket = lead?.jenisPaket ?? 'paket Umrah kami'
  return jawaban.replaceAll('{nama}', nama).replaceAll('{paket}', paket)
}

/** Split text into parts so matched keywords can be highlighted. */
export function splitHighlight(
  text: string,
  keywords: string[],
): { text: string; match: boolean }[] {
  const clean = keywords.map((k) => k.trim()).filter(Boolean)
  if (clean.length === 0) return [{ text, match: false }]
  const re = new RegExp(`(${clean.map(escapeRegExp).join('|')})`, 'gi')
  return text
    .split(re)
    .filter((p) => p !== '')
    .map((p) => ({
      text: p,
      match: clean.some((k) => k.toLowerCase() === p.toLowerCase()),
    }))
}

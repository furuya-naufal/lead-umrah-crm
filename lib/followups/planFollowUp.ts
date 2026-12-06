// Selesai / Lewati / Tambah manual follow-up (endpoint #13 & #14, Sesi 6a) — fungsi murni.
//
// Sistem hanya MENGINGATKAN (aturan 1): tidak ada kode di sini yang mengirim pesan.
//
// Log activities: enum `activity_type` tidak diubah (tanpa migration, keputusan 6 Des 2026).
// Ketiga aksi dicatat sebagai `followup_done` dengan `payload.action` = done | skipped | created
// (pola sama dengan `saran_accepted` di 5d). Seed lama tanpa `action` dibaca sebagai "done".
//
// `guard` = kolom yang harus masih sama saat UPDATE (update bersyarat). Jika follow-up sudah
// berubah duluan (selesai dari layar lain, atau dibatalkan trigger saat lead Closing/Batal)
// UPDATE tidak kena → route menjawab 409.

export type FollowUpStatus = "pending" | "done" | "skipped" | "cancelled"
export type FollowUpKind = "auto" | "manual"
export type FollowUpAction = "done" | "skipped" | "created"

export const MAX_NOTE_LENGTH = 200
/** Toleransi jam yang baru lewat (agen memilih "sekarang" lalu menekan Simpan). */
export const PAST_GRACE_MS = 60 * 1000
/** Batas jadwal ke depan (hari). */
export const MAX_DAYS_AHEAD = 365

export type FollowUpActivity = {
  type: "followup_done"
  payload: {
    action: FollowUpAction
    follow_up_id?: string
    kind: FollowUpKind
    due_at: string
    note: string | null
    by: "agen"
  }
}

// --- Selesai / Lewati ---------------------------------------------------------------------

export type StatusTarget = "done" | "skipped"

export type StatusPlan =
  | { ok: false; code: "not_pending" }
  | {
      ok: true
      patch: { status: StatusTarget; completed_at: string | null }
      guard: { status: "pending" }
      activity: FollowUpActivity
    }

export function planFollowUpStatus(
  followUp: { id: string; status: FollowUpStatus; kind: FollowUpKind; due_at: string; note: string | null },
  target: StatusTarget,
  now: Date,
): StatusPlan {
  if (followUp.status !== "pending") return { ok: false, code: "not_pending" }
  return {
    ok: true,
    // Selesai mengisi completed_at; Lewati tidak (bukan "diselesaikan").
    patch: { status: target, completed_at: target === "done" ? now.toISOString() : null },
    guard: { status: "pending" },
    activity: {
      type: "followup_done",
      payload: {
        action: target,
        follow_up_id: followUp.id,
        kind: followUp.kind,
        due_at: followUp.due_at,
        note: followUp.note,
        by: "agen",
      },
    },
  }
}

// --- Tambah manual ------------------------------------------------------------------------

export type CreateInput = { due_at: string; note?: string | null }

export type CreateRow = {
  due_at: string
  kind: "manual"
  status: "pending"
  sequence_day: null
  note: string | null
}

export type CreatePlan =
  | { ok: false; code: "invalid_due_at" | "in_the_past" | "too_far" | "note_too_long" | "lead_closed" }
  | { ok: true; row: CreateRow; activity: FollowUpActivity }

const ISO_WITH_ZONE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/

export function planFollowUpCreate(lead: { tahap: string }, input: CreateInput, now: Date): CreatePlan {
  // Lead Closing/Batal: trigger DB hanya membatalkan saat tahap BERUBAH, jadi yang baru
  // ditambahkan harus ditolak di sini.
  if (lead.tahap === "Closing" || lead.tahap === "Batal") return { ok: false, code: "lead_closed" }

  if (!ISO_WITH_ZONE_RE.test(input.due_at)) return { ok: false, code: "invalid_due_at" }
  const due = Date.parse(input.due_at)
  if (Number.isNaN(due)) return { ok: false, code: "invalid_due_at" }
  if (due < now.getTime() - PAST_GRACE_MS) return { ok: false, code: "in_the_past" }
  if (due > now.getTime() + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000) return { ok: false, code: "too_far" }

  const note = input.note?.trim() || null
  if (note && note.length > MAX_NOTE_LENGTH) return { ok: false, code: "note_too_long" }

  const dueIso = new Date(due).toISOString()
  return {
    ok: true,
    row: { due_at: dueIso, kind: "manual", status: "pending", sequence_day: null, note },
    activity: { type: "followup_done", payload: { action: "created", kind: "manual", due_at: dueIso, note, by: "agen" } },
  }
}

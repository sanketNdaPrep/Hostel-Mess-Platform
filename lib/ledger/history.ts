/**
 * Read-only history of what happened to a student's meals, built from the append-only ledger.
 * It never edits or hides events; it only picks the ones a student cares about and words them.
 * SCHEDULED events are plain bookkeeping (a slot was created) and are left out of the list.
 */

export type HistoryEventInput = {
  id: string
  event_no: number
  meal_date: string
  meal_type: string
  event_type: string
  created_at: string
}

export type HistoryTone = 'served' | 'paused' | 'disputed' | 'neutral'

export type LedgerHistoryItem = {
  id: string
  eventNo: number
  mealDate: string
  mealType: string
  /** Short tag shown on the row, for example "Paused by you". */
  tag: string
  /** One plain sentence explaining the entry. */
  detail: string
  tone: HistoryTone
  /** UTC timestamp from the database; format it for display only. */
  createdAt: string
}

type EventWording = { tag: string; detail: string; tone: HistoryTone }

const WORDING: Record<string, EventWording> = {
  STUDENT_PAUSED: {
    tag: 'Paused by you',
    detail: 'You paused this meal before the cutoff, so it was not counted as eaten.',
    tone: 'paused',
  },
  STUDENT_UNPAUSED: {
    tag: 'Resumed by you',
    detail: 'You resumed this meal, so it is scheduled again.',
    tone: 'neutral',
  },
  OWNER_MARKED_SERVED: {
    tag: 'Marked served',
    detail: 'The mess marked this meal as served.',
    tone: 'served',
  },
  OWNER_MARKED_NOT_SERVED: {
    tag: 'Not served',
    detail: 'The mess said it did not serve this meal, so it was credited back to you.',
    tone: 'disputed',
  },
  DISPUTE_OPENED: {
    tag: 'Dispute opened',
    detail: 'A dispute was opened on this meal (you reported it, or it was marked served after you paused it), so it is under review.',
    tone: 'disputed',
  },
  AUTO_SETTLED_CONSUMED: {
    tag: 'Counted as eaten',
    detail: 'Nobody reported a problem within 48 hours after the meal day, so this meal was counted as eaten.',
    tone: 'neutral',
  },
  DISPUTE_ADJUSTMENT: {
    tag: 'Dispute resolved',
    detail: 'A reviewer resolved the dispute and added a correction entry.',
    tone: 'neutral',
  },
}

/** Newest first. Unknown event types are skipped rather than guessed at. */
export function buildLedgerHistory(events: HistoryEventInput[], limit: number): LedgerHistoryItem[] {
  const items: LedgerHistoryItem[] = []
  for (const event of events) {
    const wording = WORDING[event.event_type]
    if (!wording) continue
    items.push({
      id: event.id,
      eventNo: event.event_no,
      mealDate: event.meal_date,
      mealType: event.meal_type,
      tag: wording.tag,
      detail: wording.detail,
      tone: wording.tone,
      createdAt: event.created_at,
    })
  }
  items.sort((a, b) => b.eventNo - a.eventNo)
  return items.slice(0, Math.max(0, limit))
}

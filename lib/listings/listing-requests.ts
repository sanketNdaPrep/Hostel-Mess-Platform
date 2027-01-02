/**
 * Pure rules for asking to claim or remove an imported listing, and for the admin's decision.
 * They mirror `public.listing_requests` and its functions (`submit_listing_request`,
 * `admin_decide_listing_request`); keep the two in step. The database repeats every check.
 */
import { normalizePhone } from '@/lib/profile/details'

export const REQUEST_KINDS = ['claim', 'removal'] as const
export type RequestKind = (typeof REQUEST_KINDS)[number]

export const REQUEST_DETAILS_MIN = 10
export const REQUEST_DETAILS_MAX = 500
export const DECISION_NOTE_MIN = 3
export const DECISION_NOTE_MAX = 300

export function isRequestKind(value: unknown): value is RequestKind {
  return typeof value === 'string' && (REQUEST_KINDS as readonly string[]).includes(value)
}

export type ParsedListingRequest =
  | { ok: true; kind: RequestKind; details: string; phone: string }
  | { ok: false; field: 'kind' | 'details' | 'phone'; message: string }

function collapse(raw: string): string {
  return raw.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
}

/** Checks the kind, the explanation and the phone the admin may call. Never trusts the caller. */
export function parseListingRequest(input: { kind: unknown; details: unknown; phone: unknown }): ParsedListingRequest {
  if (!isRequestKind(input.kind)) return { ok: false, field: 'kind', message: 'Choose what you are asking for.' }
  const details = typeof input.details === 'string' ? collapse(input.details) : ''
  const length = Array.from(details).length
  if (length < REQUEST_DETAILS_MIN) {
    return { ok: false, field: 'details', message: 'Write at least ' + REQUEST_DETAILS_MIN + ' characters so the admin understands.' }
  }
  if (length > REQUEST_DETAILS_MAX) {
    return { ok: false, field: 'details', message: 'Keep this within ' + REQUEST_DETAILS_MAX + ' characters.' }
  }
  const phone = typeof input.phone === 'string' ? normalizePhone(input.phone) : null
  if (!phone) return { ok: false, field: 'phone', message: 'Enter a phone number of 10 to 15 digits the admin can call.' }
  return { ok: true, kind: input.kind, details, phone }
}

export type ParsedDecisionNote =
  | { ok: true; note: string | null }
  | { ok: false; message: string }

/** A rejection needs a reason; an approval may have a short note. */
export function parseDecisionNote(approve: boolean, raw: unknown): ParsedDecisionNote {
  const note = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : ''
  if (note.length === 0) {
    return approve ? { ok: true, note: null } : { ok: false, message: 'Write the reason, so the person knows why.' }
  }
  if (note.length < DECISION_NOTE_MIN) return { ok: false, message: 'Write at least ' + DECISION_NOTE_MIN + ' characters.' }
  if (note.length > DECISION_NOTE_MAX) return { ok: false, message: 'Keep the note within ' + DECISION_NOTE_MAX + ' characters.' }
  return { ok: true, note }
}

/** Plain-words message for an error raised by the database functions. */
export function messageForListingRequestError(message: string): string {
  if (message.includes('REQUEST_ALREADY_PENDING')) return 'You already sent this request. The admin will review it soon.'
  if (message.includes('TOO_MANY_PENDING_REQUESTS')) return 'You already have 5 requests waiting. Wait for a decision before sending more.'
  if (message.includes('LISTING_NOT_AVAILABLE')) return 'This listing can no longer be claimed or removed here. Refresh and check again.'
  if (message.includes('OWNER_ROLE_REQUIRED_TO_CLAIM')) return 'Only a mess owner account can claim a listing.'
  if (message.includes('INVALID_REQUEST_DETAILS')) return 'Check the explanation and the phone number, then try again.'
  if (message.includes('STUDENT_OR_OWNER_ROLE_REQUIRED')) return 'This account cannot send listing requests.'
  return 'The request could not be sent. Check your connection and try again.'
}

/** Plain-words message for an error raised while an admin decides a request. */
export function messageForDecisionError(message: string): string {
  if (message.includes('REQUEST_NOT_PENDING')) return 'This request was already decided. Refresh the page.'
  if (message.includes('LISTING_NO_LONGER_UNCLAIMED')) return 'The listing was already claimed or changed. Reject this request and refresh.'
  if (message.includes('REQUESTER_NOT_OWNER')) return 'This person is no longer a mess owner, so the claim cannot be approved.'
  if (message.includes('REJECTION_NOTE_REQUIRED')) return 'Write the reason for rejecting.'
  if (message.includes('INVALID_DECISION_NOTE')) return 'The note must be 3 to 300 characters.'
  return 'The decision could not be saved. Refresh and try again.'
}

export const KIND_LABELS: Record<RequestKind, string> = {
  claim: 'Claim listing',
  removal: 'Remove listing',
}

export type RequestStatus = 'pending' | 'approved' | 'rejected'

/** What the person who asked sees for each state of their own request. */
export function requestStatusText(kind: RequestKind, status: RequestStatus): string {
  if (status === 'pending') return 'Waiting for the admin'
  if (status === 'approved') return kind === 'claim' ? 'Approved: the listing is now yours' : 'Approved: the listing was removed'
  return 'Not approved'
}

export function isRequestStatus(value: unknown): value is RequestStatus {
  return value === 'pending' || value === 'approved' || value === 'rejected'
}

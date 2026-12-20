/**
 * Rules for the reason an owner gives when rejecting a payment request.
 * Shared by the owner form and the Server Action; the database repeats the same
 * 3 to 200 character check (`subscriptions_rejection_reason_check`).
 */
export const REJECTION_REASON_MIN_LENGTH = 3
export const REJECTION_REASON_MAX_LENGTH = 200

export type RejectionReasonResult =
  | { valid: true; reason: string }
  | { valid: false; message: string }

/** Collapses stray whitespace and checks the length. Never trusts the caller. */
export function normalizeRejectionReason(input: unknown): RejectionReasonResult {
  if (typeof input !== 'string') {
    return { valid: false, message: 'Write a short reason for the student.' }
  }
  const reason = input.replace(/\s+/g, ' ').trim()
  if (reason.length < REJECTION_REASON_MIN_LENGTH) {
    return { valid: false, message: 'Write at least ' + REJECTION_REASON_MIN_LENGTH + ' characters so the student understands.' }
  }
  if (reason.length > REJECTION_REASON_MAX_LENGTH) {
    return { valid: false, message: 'Keep the reason within ' + REJECTION_REASON_MAX_LENGTH + ' characters.' }
  }
  return { valid: true, reason }
}

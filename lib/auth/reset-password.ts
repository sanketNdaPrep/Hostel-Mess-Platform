/** Pure helpers for the forgot-password flow. Kept free of Next.js and Supabase so they can be tested. */

/** Where the e-mailed link finally lands. The callback only ever sends people to this one path. */
export const RESET_PATH = '/reset-password'

/**
 * Short-lived cookie set by `/auth/callback` after a valid reset link was exchanged. The reset page and
 * action need it, so a person who is merely signed in cannot change a password without the current one.
 */
export const RESET_COOKIE = 'pw_reset'
export const RESET_COOKIE_MAX_AGE_SECONDS = 15 * 60

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 72

/** Only the exact reset path counts as a reset request; any other `next` value is ignored (no open redirect). */
export function isResetNext(next: string | null | undefined): boolean {
  return next === RESET_PATH
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254
}

export type NewPasswordProblem = 'too_short' | 'too_long' | 'mismatch'

/** Checks the two password boxes. Returns the first problem, or null when the password can be used. */
export function validateNewPassword(password: string, confirm: string): NewPasswordProblem | null {
  if (password.length < PASSWORD_MIN_LENGTH) return 'too_short'
  // bcrypt, which Supabase uses, only reads the first 72 bytes; refuse longer ones instead of cutting them silently.
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_LENGTH) return 'too_long'
  if (password !== confirm) return 'mismatch'
  return null
}

/** The redirect address Supabase puts in the e-mail. It must be allowed in Supabase Auth > URL configuration. */
export function resetRedirectUrl(origin: string): string {
  return new URL('/auth/callback', origin).toString() + '?next=' + RESET_PATH
}

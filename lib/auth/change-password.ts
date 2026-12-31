import { validateNewPassword } from '@/lib/auth/reset-password'

/** Pure rules for the "Change password" card on the profile pages. No Next.js or Supabase here. */

export type ChangePasswordError =
  | 'missing_current'
  | 'weak_password'
  | 'too_long'
  | 'mismatch'
  | 'same_password'
  | 'wrong_current'
  | 'breached_password'
  | 'session'
  | 'failed'

export const CHANGE_PASSWORD_MESSAGES: Record<ChangePasswordError, string> = {
  missing_current: 'Enter your current password.',
  weak_password: 'Use a new password with at least 8 characters.',
  too_long: 'That password is too long. Use at most 72 characters.',
  mismatch: 'The two new passwords are not the same. Type them again.',
  same_password: 'Choose a new password that is different from your current one.',
  wrong_current: 'Your current password is not correct.',
  breached_password: 'That password has appeared in a known data breach. Please choose a different one.',
  session: 'Your session has ended. Please log in again.',
  failed: 'We could not change your password. Please try again.',
}

/** Checks the three boxes before anything is sent to the auth service. Returns the first problem or null. */
export function validateChangePassword(current: string, password: string, confirm: string): ChangePasswordError | null {
  if (current.length === 0) return 'missing_current'
  const problem = validateNewPassword(password, confirm)
  if (problem === 'too_short') return 'weak_password'
  if (problem === 'too_long') return 'too_long'
  if (problem === 'mismatch') return 'mismatch'
  if (password === current) return 'same_password'
  return null
}

export type PasswordStrength = { level: 0 | 1 | 2 | 3; label: string }

/**
 * A rough hint for the person typing, shown under the new-password box. It is NOT a security check:
 * the server still enforces the length rule and the breach check.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (password.length === 0) return { level: 0, label: '' }
  if (password.length < 8) return { level: 0, label: 'Too short: use at least 8 characters' }
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length
  const points = (password.length >= 12 ? 1 : 0) + (kinds >= 3 ? 1 : 0) + (password.length >= 16 || kinds === 4 ? 1 : 0)
  if (points === 0) return { level: 1, label: 'Weak: add length or mix letters, numbers and symbols' }
  if (points === 1) return { level: 2, label: 'Okay: a little longer or more varied would be better' }
  return { level: 3, label: 'Strong' }
}

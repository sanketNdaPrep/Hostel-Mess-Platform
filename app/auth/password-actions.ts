'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { isPasswordBreached } from '@/lib/auth/password-policy'
import { RESET_COOKIE, isValidEmail, resetRedirectUrl, validateNewPassword } from '@/lib/auth/reset-password'
import { timed } from '@/lib/monitoring/timing'

function readString(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value : ''
}

/**
 * Sends the reset e-mail. The reply is the same whether or not the address has an account, so this page
 * can never be used to find out who is registered. Only a bad address, a missing configuration, a rate
 * limit or a failed send give a different message, and none of those depends on the account existing.
 */
export async function requestPasswordResetAction(formData: FormData): Promise<void> {
  const email = readString(formData, 'email').trim().toLowerCase()
  if (!isValidEmail(email)) redirect('/forgot-password?error=invalid_email')

  const requestHeaders = await headers()
  const origin = process.env.NEXT_PUBLIC_SITE_URL || requestHeaders.get('origin')
  if (!origin) redirect('/forgot-password?error=configuration')

  let redirectTo: string
  try {
    redirectTo = resetRedirectUrl(origin)
  } catch {
    redirect('/forgot-password?error=configuration')
  }

  const supabase = await createClient()
  const { error } = await timed('auth.reset_request', () => supabase.auth.resetPasswordForEmail(email, { redirectTo }))
  if (error) {
    if (error.status === 429 || error.code === 'over_email_send_rate_limit') redirect('/forgot-password?error=rate_limited')
    redirect('/forgot-password?error=send_failed')
  }
  redirect('/forgot-password?notice=sent')
}

/**
 * Sets the new password after a reset link. Needs both the session made by the e-mailed link and the
 * short-lived cookie the callback sets. Afterwards every session is ended, so the person logs in again
 * with the new password and any device that had the old one is signed out.
 */
export async function updatePasswordAction(formData: FormData): Promise<void> {
  const cookieStore = await cookies()
  if (!cookieStore.get(RESET_COOKIE)) redirect('/forgot-password?error=link_expired')

  const supabase = await createClient()
  const { data: userData, error: userError } = await timed('auth.reset_get_user', () => supabase.auth.getUser())
  if (userError || !userData.user) redirect('/forgot-password?error=link_expired')

  const password = readString(formData, 'password')
  const confirm = readString(formData, 'confirm_password')
  const problem = validateNewPassword(password, confirm)
  if (problem === 'mismatch') redirect('/reset-password?error=mismatch')
  if (problem === 'too_long') redirect('/reset-password?error=too_long')
  if (problem) redirect('/reset-password?error=weak_password')
  if (await timed('auth.breach_check', () => isPasswordBreached(password))) redirect('/reset-password?error=breached_password')

  const { error } = await timed('auth.reset_update', () => supabase.auth.updateUser({ password }))
  if (error) {
    if (error.code === 'same_password') redirect('/reset-password?error=same_password')
    if (error.code === 'weak_password') redirect('/reset-password?error=weak_password')
    redirect('/reset-password?error=failed')
  }

  cookieStore.delete(RESET_COOKIE)
  await supabase.auth.signOut({ scope: 'global' })
  redirect('/login?notice=password_changed')
}

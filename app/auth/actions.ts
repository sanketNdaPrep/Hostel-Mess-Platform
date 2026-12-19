"use server"

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { isPasswordBreached } from '@/lib/auth/password-policy'
import { timed } from '@/lib/monitoring/timing'

type AccountIntent = 'student' | 'mess_owner'
type ServerClient = Awaited<ReturnType<typeof createClient>>

function readString(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value : ''
}
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

async function redirectForUser(supabase: ServerClient, userId: string, signupIntent?: AccountIntent): Promise<never> {
  const { data: profile, error } = await timed('auth.profile_role', () =>
    supabase.from('profiles').select('role').eq('id', userId).maybeSingle())
  const role = (profile as { role: string | null } | null)?.role

  if (error || !role) redirect('/access-denied?reason=profile')
  // Only the trusted database role decides access. Signup metadata is never
  // used to grant permissions; it only selects this informational page.
  if (role === 'mess_owner') redirect('/owner-dashboard')
  if (role === 'student' && signupIntent === 'mess_owner') redirect('/apply-owner')
  if (role === 'student') redirect('/student-dashboard')
  redirect('/access-denied?reason=role')
}

export async function signInAction(formData: FormData): Promise<void> {
  const email = readString(formData, 'email').trim().toLowerCase()
  const password = readString(formData, 'password')
  if (!email || !password || !isValidEmail(email)) redirect('/login?error=missing_fields')

  const supabase = await createClient()
  const { data, error } = await timed('auth.sign_in', () => supabase.auth.signInWithPassword({ email, password }))
  if (error || !data.user) redirect('/login?error=invalid_credentials')

  const user = data.user

  const signupIntent: AccountIntent | undefined =
    user.user_metadata.signup_intent === 'mess_owner' ? 'mess_owner' : undefined
  await redirectForUser(supabase, user.id, signupIntent)
}

export async function signUpAction(formData: FormData): Promise<void> {
  const fullName = readString(formData, 'full_name').trim()
  const email = readString(formData, 'email').trim().toLowerCase()
  const password = readString(formData, 'password')
  const requestedType = readString(formData, 'account_type')
  const accountType: AccountIntent = requestedType === 'mess_owner' ? 'mess_owner' : 'student'

  if (fullName.length < 2 || fullName.length > 100 || !isValidEmail(email) ||
      !['student', 'mess_owner'].includes(requestedType)) {
    redirect('/register?error=invalid_fields')
  }
  if (password.length < 8) redirect('/register?error=weak_password')
  if (await timed('auth.breach_check', () => isPasswordBreached(password))) redirect('/register?error=breached_password')

  const requestHeaders = await headers()
  const origin = process.env.NEXT_PUBLIC_SITE_URL || requestHeaders.get('origin')
  if (!origin) redirect('/register?error=configuration')

  let emailRedirectTo: string
  try {
    emailRedirectTo = new URL('/auth/callback', origin).toString()
  } catch {
    redirect('/register?error=configuration')
  }

  const supabase = await createClient()
  const { data, error } = await timed('auth.sign_up', () => supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: {
        full_name: fullName,
        // Informational signup intent only; never used to grant privileges.
        signup_intent: accountType,
      },
    },
  }))
  if (error) redirect('/register?error=signup_failed')
  if (!data.session || !data.user) redirect('/login?notice=check_email')

  await redirectForUser(supabase, data.user.id, accountType)
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login?notice=signed_out')
}
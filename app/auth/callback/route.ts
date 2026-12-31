import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { RESET_COOKIE, RESET_COOKIE_MAX_AGE_SECONDS, RESET_PATH, isResetNext } from '@/lib/auth/reset-password'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  // Only the exact reset path counts; any other value of `next` is ignored.
  const isReset = isResetNext(requestUrl.searchParams.get('next'))
  const failure = isReset ? '/forgot-password?error=link_expired' : '/login?error=verification_failed'
  if (!code) return NextResponse.redirect(new URL(failure, requestUrl.origin))

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) return NextResponse.redirect(new URL(failure, requestUrl.origin))

  if (isReset) {
    // The reset page and action also need this short-lived cookie (see lib/auth/reset-password.ts).
    const response = NextResponse.redirect(new URL(RESET_PATH, requestUrl.origin))
    response.cookies.set(RESET_COOKIE, '1', {
      httpOnly: true,
      secure: requestUrl.protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      maxAge: RESET_COOKIE_MAX_AGE_SECONDS,
    })
    return response
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login?error=verification_failed', requestUrl.origin))

  const { data: profile, error: profileError } = await supabase
    .from('profiles').select('role').eq('id', user.id).maybeSingle()
  const role = (profile as { role: string | null } | null)?.role
  if (profileError || !role) return NextResponse.redirect(new URL('/access-denied?reason=profile', requestUrl.origin))

  let destination = '/access-denied?reason=role'
  if (role === 'mess_owner') destination = '/owner-dashboard'
  else if (role === 'student' && user.user_metadata.signup_intent === 'mess_owner') destination = '/apply-owner'
  else if (role === 'student') destination = '/student-dashboard'

  return NextResponse.redirect(new URL(destination, requestUrl.origin))
}
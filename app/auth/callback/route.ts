import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  if (!code) {
    return NextResponse.redirect(new URL('/login?error=verification_failed', requestUrl.origin))
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    return NextResponse.redirect(new URL('/login?error=verification_failed', requestUrl.origin))
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.redirect(new URL('/login?error=verification_failed', requestUrl.origin))
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profileError || !profile) {
    return NextResponse.redirect(new URL('/access-denied?reason=profile', requestUrl.origin))
  }

  let destination = '/access-denied?reason=role'
  if (profile.role === 'mess_owner') destination = '/owner-dashboard'
  else if (profile.role === 'student' && user.user_metadata.signup_intent === 'mess_owner') {
    destination = '/owner-pending'
  } else if (profile.role === 'student') destination = '/student-dashboard'

  return NextResponse.redirect(new URL(destination, requestUrl.origin))
}
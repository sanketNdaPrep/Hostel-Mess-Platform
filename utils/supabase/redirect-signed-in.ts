import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { dashboardPathForRole } from '@/lib/auth/dashboard-path'
import { timed } from '@/lib/monitoring/timing'

/**
 * Public pages (home, log in, register) call this first. A visitor who already has a valid session is
 * sent to their own dashboard, so tapping the logo never shows a log-in form to someone signed in.
 * A signed-out visitor, or any failure while checking, simply returns and the public page renders.
 * The role is read from `profiles` (never from user metadata); an unknown role is not redirected.
 */
export async function redirectSignedInUser(): Promise<void> {
  let target: string | null = null
  try {
    const supabase = await createClient()
    const { data, error } = await timed('public.get_claims', () => supabase.auth.getClaims())
    const sub = error ? null : data?.claims.sub
    if (typeof sub === 'string' && sub.length > 0) {
      const { data: profile } = await timed('public.profile_role', () =>
        supabase.from('profiles').select('role').eq('id', sub).maybeSingle())
      target = dashboardPathForRole(profile?.role)
    }
  } catch {
    // Never block a public page because the session check failed.
    return
  }
  // redirect() throws, so it must stay outside the try block.
  if (target) redirect(target)
}

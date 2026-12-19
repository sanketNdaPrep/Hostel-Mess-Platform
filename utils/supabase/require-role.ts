import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { timed } from '@/lib/monitoring/timing'

export type AppRole = 'student' | 'mess_owner' | 'admin'
export type SessionUser = { id: string }

// Identity check for server code.
// - student / mess_owner: getClaims() verifies the access token's signature and expiry (locally against the
//   project's public signing keys, or through the Auth server on projects with a symmetric secret). This is
//   the documented way to authorise a request and avoids a network round trip on every page and action.
//   The database role is still read fresh from `profiles` below, and RLS enforces access with the same JWT.
// - admin: getUser() asks the Auth server, so a revoked or signed-out admin session is rejected immediately.
// Wrapped in React cache() so a page, its layout and its actions share one check per request.
export const requireRole = cache(async function requireRole(requiredRole: AppRole): Promise<SessionUser> {
  const supabase = await createClient()
  let userId: string | null = null

  if (requiredRole === 'admin') {
    const { data: { user }, error } = await timed('guard.get_user', () => supabase.auth.getUser())
    userId = error ? null : user?.id ?? null
  } else {
    const { data, error } = await timed('guard.get_claims', () => supabase.auth.getClaims())
    const sub = error ? null : data?.claims.sub
    userId = typeof sub === 'string' && sub.length > 0 ? sub : null
  }

  if (!userId) redirect('/login?error=session_required')

  const { data: profile, error: profileError } = await timed('guard.profile_role', () =>
    supabase.from('profiles').select('role').eq('id', userId).maybeSingle())

  if (profileError || profile?.role !== requiredRole) {
    redirect('/access-denied?required=' + requiredRole)
  }

  return { id: userId }
})

import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

export type AppRole = 'student' | 'mess_owner' | 'admin'

export async function requireRole(requiredRole: AppRole) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login?error=session_required')

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError || profile?.role !== requiredRole) {
    redirect('/access-denied?required=' + requiredRole)
  }

  return user
}

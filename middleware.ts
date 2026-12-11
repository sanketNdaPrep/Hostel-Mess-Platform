import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/database'

export async function middleware(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(new URL('/login?error=configuration', request.url))
  }

  let response = NextResponse.next({ request })
  const supabase = createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  // Validate the JWT with Supabase Auth. Never authorize from getSession()
  // or user-editable Auth metadata.
  const { data: { user } } = await supabase.auth.getUser()

  const redirectWithRefreshedCookies = (destination: URL) => {
    const redirectResponse = NextResponse.redirect(destination)
    response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie))
    return redirectResponse
  }

  if (!user) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.search = ''
    loginUrl.searchParams.set('error', 'session_required')
    return redirectWithRefreshedCookies(loginUrl)
  }

  const isOwnerRoute = request.nextUrl.pathname.startsWith('/owner-dashboard')
  const requiredRole = isOwnerRoute ? 'mess_owner' : 'student'
  const { data: profile, error } = await supabase
    .from('profiles').select('role').eq('id', user.id).maybeSingle()
  const role = (profile as { role: string | null } | null)?.role

  if (error || !role || role !== requiredRole) {
    const deniedUrl = request.nextUrl.clone()
    deniedUrl.pathname = '/access-denied'
    deniedUrl.search = ''
    deniedUrl.searchParams.set('required', requiredRole)
    return redirectWithRefreshedCookies(deniedUrl)
  }

  return response
}

export const config = {
  matcher: ['/student-dashboard/:path*', '/owner-dashboard/:path*'],
}
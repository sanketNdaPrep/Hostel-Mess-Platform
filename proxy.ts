import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/database'
import { timed } from '@/lib/monitoring/timing'

export async function proxy(request: NextRequest) {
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
      setAll(
        cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>,
        headers: Record<string, string>
      ) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
        Object.entries(headers).forEach(([name, value]) => {
          response.headers.set(name, value)
        })
      },
    },
  })

  if (request.nextUrl.pathname.startsWith('/admin-dashboard')) {
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.redirect(new URL('/login?error=session_required', request.url))
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError || profile?.role !== 'admin') {
      return NextResponse.redirect(new URL('/access-denied?required=admin', request.url))
    }

    return response
  }

  // Every other matched route (dashboards and /apply-owner) only needs the session refreshed here:
  // getClaims() refreshes a nearly expired token and writes the new cookies onto the response.
  // Server Components cannot set cookies, so a route that checks the session but is missing from
  // the matcher can burn a rotated refresh token and sign the user out.
  await timed('proxy.get_claims', () => supabase.auth.getClaims())
  return response
}

export const config = {
  // The public entry pages (/, /login, /register) also read the session to send signed-in people to their
  // dashboard, so they must refresh the session cookie here like every other route that checks it.
  matcher: ['/', '/login', '/register', '/reset-password', '/student-dashboard/:path*', '/owner-dashboard/:path*', '/admin-dashboard/:path*', '/apply-owner/:path*'],
}

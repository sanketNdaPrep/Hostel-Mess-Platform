import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/database'

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  // Keep the legacy publishable anon key as a temporary fallback until Vercel
  // environments have been migrated to NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error('Missing Supabase URL or publishable key environment variables.')
  }

  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey)
}

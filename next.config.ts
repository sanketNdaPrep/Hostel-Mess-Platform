import type { NextConfig } from 'next'

// Only this project's public Supabase Storage files may be resized by /_next/image.
// Other cover-image hosts are rendered unoptimized (see lib/discovery/images.ts).
function supabaseImagePatterns(): NonNullable<NonNullable<NextConfig['images']>['remotePatterns']> {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!raw) return []
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return []
    return [
      {
        protocol: 'https',
        hostname: url.hostname,
        port: '',
        pathname: '/storage/v1/object/public/**',
        search: '',
      },
    ]
  } catch {
    return []
  }
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: supabaseImagePatterns(),
    formats: ['image/avif', 'image/webp'],
  },
}

export default nextConfig

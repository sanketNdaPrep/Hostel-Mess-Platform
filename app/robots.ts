import type { MetadataRoute } from 'next'
import { getSiteUrl } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl()
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/login', '/register'],
        disallow: [
          '/student-dashboard',
          '/owner-dashboard',
          '/admin-dashboard',
          '/apply-owner',
          '/owner-pending',
          '/access-denied',
          '/auth/',
          '/forgot-password',
          '/reset-password',
        ],
      },
    ],
    sitemap: siteUrl + '/sitemap.xml',
    host: siteUrl,
  }
}

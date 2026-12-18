import type { MetadataRoute } from 'next'
import { PUBLIC_PATHS, getSiteUrl } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl()
  return PUBLIC_PATHS.map((path) => ({
    url: siteUrl + (path === '/' ? '' : path),
    changeFrequency: path === '/' ? 'weekly' : 'monthly',
    priority: path === '/' ? 1 : 0.6,
  }))
}

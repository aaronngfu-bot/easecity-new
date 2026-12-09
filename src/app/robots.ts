import type { MetadataRoute } from 'next'
import { canonicalUrl } from '@/lib/site-url'

const BASE_URL = canonicalUrl()

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/dashboard/', '/api/', '/login', '/register', '/signup'],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  }
}

import { headers } from 'next/headers'

const PRODUCTION = 'https://easecity.hk'
const isLocal = (u: string | undefined) => !u || /localhost|127\.0\.0\.1/.test(u)
const trim = (u: string) => u.replace(/\/+$/, '')
/** Vercel's production domain for this project (system env), else ours. */
const vercelProductionUrl = () =>
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : PRODUCTION

/** On Vercel a development NEXTAUTH_URL (localhost) would send every sign-in
 *  redirect to localhost; replace it before NextAuth reads it. */
export function guardNextAuthUrl() {
  if (process.env.VERCEL && isLocal(process.env.NEXTAUTH_URL)) {
    process.env.NEXTAUTH_URL =
      process.env.VERCEL_ENV === 'production' || !process.env.VERCEL_URL ? vercelProductionUrl() : `https://${process.env.VERCEL_URL}`
  }
}

/**
 * Absolute base URL for links in emails, copied client links and payment
 * return URLs. Order: an explicit SITE_URL / NEXT_PUBLIC_SITE_URL; the host
 * of the current request; the Vercel deployment; easecity.hk. A localhost
 * value is only used when actually running locally — on Vercel it is
 * ignored, so a development NEXTAUTH_URL can never leak into client links.
 */
export function siteUrl(): string {
  const onVercel = !!process.env.VERCEL
  for (const v of [process.env.SITE_URL, process.env.NEXT_PUBLIC_SITE_URL]) {
    if (v && !(onVercel && isLocal(v))) return trim(v)
  }
  try {
    const h = headers()
    const host = h.get('x-forwarded-host') || h.get('host')
    if (host && !(onVercel && isLocal(host))) {
      const proto = h.get('x-forwarded-proto') || (isLocal(host) ? 'http' : 'https')
      return `${proto}://${host}`
    }
  } catch {
    // Outside a request (build, scripts): fall through.
  }
  if (process.env.VERCEL_ENV === 'production') return vercelProductionUrl()
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  const auth = process.env.NEXTAUTH_URL
  if (auth && !(onVercel && isLocal(auth))) return trim(auth)
  return onVercel ? PRODUCTION : 'http://localhost:3000'
}

/** Canonical public URL for build-time output (sitemap, robots) — never
 *  reads request headers. */
export function canonicalUrl(): string {
  const v = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL
  return v && !isLocal(v) ? trim(v) : PRODUCTION
}

/** Sender for client-facing documents (quotes, invoices, receipts). The
 *  easecity.hk domain is verified in Resend. Login codes keep AUTH_EMAIL_FROM. */
export const DOCS_EMAIL_FROM = process.env.DOCS_EMAIL_FROM || 'EaseCity <info@easecity.hk>'

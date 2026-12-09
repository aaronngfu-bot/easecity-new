import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { quotePdfFromRecord } from '@/lib/quote-pdf'

export const dynamic = 'force-dynamic'

/**
 * GET /api/quote/[id]/pdf?token=…[&lang=zh][&chop=0|1][&download=1]
 * Serves the quote as a generated PDF. Auth: magic-link token OR admin
 * session. Signed quotes embed the customer's hand-drawn signature; our
 * signatory and chop come from the quote's issuer fields. Only an admin may
 * override the chop with `chop=` — a client always gets what was issued.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const search = new URL(req.url).searchParams
  const token = search.get('token')

  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const byToken = !!token && token === quote.quoteToken
  let admin = false
  if (!byToken) {
    const session = await getServerSession(authOptions)
    admin = !!session?.user && isAdmin(session.user.role)
  }
  if (!byToken && !admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const chopParam = search.get('chop')
  const pdf = await quotePdfFromRecord(quote, {
    language: search.get('lang') === 'zh' ? 'zh' : 'en',
    withChop: admin && (chopParam === '0' || chopParam === '1') ? chopParam === '1' : undefined,
  })

  const disposition = search.get('download') === '1' ? 'attachment' : 'inline'
  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${quote.number}.pdf"`,
      'Cache-Control': 'no-store',
    },
  })
}

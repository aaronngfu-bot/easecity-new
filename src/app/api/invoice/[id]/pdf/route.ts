import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { invoicePdfFromRecord } from '@/lib/invoice-pdf'

export const dynamic = 'force-dynamic'

/**
 * GET /api/invoice/[id]/pdf?token=…[&lang=zh][&chop=0|1][&download=1]
 * Auth: the invoice's access token (emailed link) OR admin session. Only an
 * admin may override the chop; a client always gets what was issued.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const search = new URL(req.url).searchParams
  const token = search.get('token')

  const invoice = await prisma.invoice.findUnique({ where: { id } })
  if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const byToken = !!token && token === invoice.accessToken
  let admin = false
  if (!byToken) {
    const session = await getServerSession(authOptions)
    admin = !!session?.user && isAdmin(session.user.role)
  }
  if (!byToken && !admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const chopParam = search.get('chop')
  const pdf = await invoicePdfFromRecord(invoice, {
    language: search.get('lang') === 'zh' ? 'zh' : search.get('lang') === 'en' ? 'en' : invoice.language === 'en' ? 'en' : 'zh',
    withChop: admin && (chopParam === '0' || chopParam === '1') ? chopParam === '1' : undefined,
  })

  const disposition = search.get('download') === '1' ? 'attachment' : 'inline'
  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${invoice.number}.pdf"`,
      'Cache-Control': 'no-store',
    },
  })
}

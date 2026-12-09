import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { receiptPdfFromRecord } from '@/lib/receipt-pdf'

export const dynamic = 'force-dynamic'

/**
 * GET /api/receipt/[id]/pdf?token=…[&lang=zh][&chop=1][&download=1]
 * Serves the receipt as a generated PDF. Auth: access token OR admin session
 * OR logged-in client whose email matches. Only an admin may add the chop.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const search = new URL(req.url).searchParams
  const token = search.get('token')

  const receipt = await prisma.receipt.findUnique({ where: { id } })
  if (!receipt) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const byToken = !!token && token === receipt.accessToken
  let admin = false
  let owner = false
  if (!byToken) {
    const session = await getServerSession(authOptions)
    admin = !!session?.user && isAdmin(session.user.role)
    owner = !!session?.user?.email && session.user.email === receipt.clientEmail
  }
  if (!byToken && !admin && !owner) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const pdf = await receiptPdfFromRecord(receipt, {
    withChop: admin && search.get('chop') === '1',
    language: search.get('lang') === 'zh' ? 'zh' : 'en',
  })

  const disposition = search.get('download') === '1' ? 'attachment' : 'inline'
  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${receipt.number}.pdf"`,
      'Cache-Control': 'no-store',
    },
  })
}

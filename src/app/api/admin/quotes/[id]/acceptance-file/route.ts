import { NextResponse } from 'next/server'
import { put } from '@vercel/blob'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'

const TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

/**
 * POST /api/admin/quotes/[id]/acceptance-file — staff upload of the proof of
 * acceptance (signed copy, email or message screenshot). Returns the stored
 * URL; recordQuoteAcceptance attaches it to the quote.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })

  const quote = await prisma.quote.findUnique({ where: { id: params.id }, select: { number: true } })
  if (!quote) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })

  const file = (await req.formData()).get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'FILE_REQUIRED' }, { status: 400 })
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: 'FILE_TOO_LARGE' }, { status: 413 })
  const ext = TYPES[file.type]
  if (!ext) return NextResponse.json({ error: 'FILE_TYPE' }, { status: 415 })

  try {
    // Explicit token: see the note in api/quote/[id]/signed-pdf.
    const token = process.env.BLOB_READ_WRITE_TOKEN
    const blob = await put(`quote-acceptance/${quote.number}-${Date.now()}.${ext}`, file, {
      access: 'public',
      contentType: file.type,
      ...(token && { token }),
    })
    return NextResponse.json({ url: blob.url, name: file.name.slice(0, 200) })
  } catch (e) {
    console.error('[acceptance-file] upload failed:', e)
    return NextResponse.json({ error: 'UPLOAD_FAILED' }, { status: 500 })
  }
}

import { NextResponse } from 'next/server'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { PO_BLOB_PREFIX, PO_FILE_MAX, PO_FILE_TYPES } from '@/lib/purchase-orders'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/purchase-orders/upload — issues a short-lived token for a
 * browser-to-Blob upload of a purchase-order file (direct upload, so files
 * above the 4.5 MB function body limit work). Admins only; the file is not
 * attached to anything until a server action records it.
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })

  try {
    const body = (await req.json()) as HandleUploadBody
    const result = await handleUpload({
      body,
      request: req,
      token: process.env.BLOB_READ_WRITE_TOKEN,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(PO_BLOB_PREFIX) || pathname.includes('..')) throw new Error('INVALID_PATH')
        return {
          allowedContentTypes: [...PO_FILE_TYPES],
          maximumSizeInBytes: PO_FILE_MAX,
          addRandomSuffix: true,
        }
      },
    })
    return NextResponse.json(result)
  } catch (e) {
    console.error('[po-upload] token failed:', e)
    return NextResponse.json({ error: 'UPLOAD_FAILED' }, { status: 400 })
  }
}

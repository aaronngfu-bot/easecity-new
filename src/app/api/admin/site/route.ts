import { z } from 'zod'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { withErrorHandler, AuthError, ForbiddenError } from '@/lib/api-handler'
import { apiSuccess } from '@/lib/api-response'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'

const settingsSchema = z.object({
  ecshare_logo_url: z.string().max(500).nullable().optional(),
  // Company payment details for quotes/receipts (PDF letterhead & bank block)
  'pay:companyName': z.string().max(200).nullable().optional(),
  'pay:companyBrNo': z.string().max(60).nullable().optional(),
  'pay:companyAddress': z.string().max(500).nullable().optional(),
  'pay:bankName': z.string().max(200).nullable().optional(),
  'pay:accountName': z.string().max(200).nullable().optional(),
  'pay:accountNumber': z.string().max(60).nullable().optional(),
  'pay:fpsId': z.string().max(100).nullable().optional(),
  'pay:paymentTerms': z.string().max(300).nullable().optional(),
  'pay:termsAndConditions': z.string().max(12000).nullable().optional(),
  'pay:hideAddress': z.enum(['true', 'false']).nullable().optional(),
  'pay:contactName': z.string().max(120).nullable().optional(),
  'pay:contactEmail': z.string().email().max(255).nullable().optional().or(z.literal('')),
  'pay:contactTitle': z.string().max(120).nullable().optional(),
  // Must be on our Blob store — the PDF builder fetches it server-side.
  'pay:companyChopUrl': z
    .string()
    .max(500)
    .refine((v) => !v || /^https:\/\/[a-z0-9.-]+\.public\.blob\.vercel-storage\.com\//i.test(v), 'Chop must be uploaded here')
    .nullable()
    .optional(),
})

/** Read site settings (admin). */
export const GET = withErrorHandler(async () => {
  const session = await getServerSession(authOptions)
  if (!session?.user) throw new AuthError()
  if (!isAdmin(session.user.role)) throw new ForbiddenError()

  const rows = await prisma.siteSetting.findMany()
  const settings: Record<string, string | null> = {}
  for (const r of rows) settings[r.key] = r.value
  return apiSuccess(settings)
})

/** Upsert site settings (admin). */
export const PATCH = withErrorHandler(async (req) => {
  const session = await getServerSession(authOptions)
  if (!session?.user) throw new AuthError()
  if (!isAdmin(session.user.role)) throw new ForbiddenError()

  const body = settingsSchema.parse(await req.json())

  for (const [key, value] of Object.entries(body)) {
    await prisma.siteSetting.upsert({
      where: { key },
      update: { value: value ?? null },
      create: { key, value: value ?? null },
    })
  }

  const rows = await prisma.siteSetting.findMany()
  const settings: Record<string, string | null> = {}
  for (const r of rows) settings[r.key] = r.value
  return apiSuccess(settings)
})
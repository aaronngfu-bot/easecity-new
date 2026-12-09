'use server'

import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'

const STATUSES = ['new', 'read', 'replied', 'archived'] as const
export type ContactStatus = (typeof STATUSES)[number]

export async function setContactStatus(id: string, status: ContactStatus) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) throw new Error('Unauthorized')
  if (!STATUSES.includes(status)) throw new Error('Invalid status')
  await prisma.contactSubmission.update({ where: { id }, data: { status } })
  revalidatePath('/admin/contacts')
  return { ok: true }
}

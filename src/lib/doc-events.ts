import { prisma } from '@/lib/db'

export type DocType = 'quote' | 'invoice' | 'receipt' | 'order' | 'po'

export interface Actor {
  id?: string | null
  name?: string | null
}

/** Staff actor from a NextAuth session. */
export function staffActor(session: { user?: { id?: string; name?: string | null; email?: string | null } } | null): Actor {
  return { id: session?.user?.id ?? null, name: session?.user?.name || session?.user?.email || 'Staff' }
}

/**
 * Appends to a document's activity log. Logging is a record of the action,
 * never a condition for it: failures are reported and swallowed.
 */
export async function recordEvent(docType: DocType, docId: string, action: string, actor: Actor | null, detail?: string | null) {
  try {
    await prisma.docEvent.create({
      data: {
        docType,
        docId,
        action,
        actorId: actor?.id ?? null,
        actorName: actor?.name?.slice(0, 120) ?? null,
        detail: detail?.slice(0, 500) ?? null,
      },
    })
  } catch (e) {
    console.error('[doc-events] failed to record', docType, action, e)
  }
}

export function docEvents(docType: DocType, docId: string) {
  return prisma.docEvent.findMany({ where: { docType, docId }, orderBy: { createdAt: 'desc' }, take: 100 })
}

/** Who created each document (first "created" event), for list pages. */
export async function creators(docType: DocType, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const rows = await prisma.docEvent.findMany({
    where: { docType, docId: { in: ids }, action: 'created' },
    select: { docId: true, actorName: true },
  })
  return new Map(rows.map((r) => [r.docId, r.actorName ?? '—']))
}

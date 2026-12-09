import { prisma } from '@/lib/db'

/**
 * Re-derives an accepted quote's status from its documents after an invoice
 * or receipt changes: a valid receipt → paid, else a live invoice →
 * invoiced (converted), else accepted. Quotes that were never accepted, or
 * were cancelled, are left alone.
 */
export async function syncQuoteStatus(quoteId: string | null | undefined): Promise<void> {
  if (!quoteId) return
  const quote = await prisma.quote.findUnique({ where: { id: quoteId }, select: { status: true, confirmedAt: true } })
  if (!quote || !['confirmed', 'converted', 'paid'].includes(quote.status)) return

  const invoices = await prisma.invoice.findMany({ where: { quoteId, status: { not: 'void' } }, select: { id: true } })
  const receipts = await prisma.receipt.count({
    where: { status: 'issued', OR: [{ quoteId }, { invoiceId: { in: invoices.map((i) => i.id) } }] },
  })
  const next = receipts ? 'paid' : invoices.length ? 'converted' : 'confirmed'
  if (next !== quote.status) {
    await prisma.quote.update({ where: { id: quoteId }, data: { status: next, ...(!quote.confirmedAt && { confirmedAt: new Date() }) } })
  }
}

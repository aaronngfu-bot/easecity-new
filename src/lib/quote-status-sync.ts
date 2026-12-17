import { prisma } from '@/lib/db'
import { lineItemsTotal, readLineItems } from '@/lib/line-items'

/**
 * Re-derives an accepted quote's status from its documents after an invoice
 * or receipt changes: receipts covering the quote total → paid, else a live
 * invoice → invoiced (converted), else accepted. Billing by stage means one
 * receipt is not enough for "paid" until the receipts add up to the quote.
 * Quotes that were never accepted, or were cancelled, are left alone.
 */
export async function syncQuoteStatus(quoteId: string | null | undefined): Promise<void> {
  if (!quoteId) return
  const quote = await prisma.quote.findUnique({ where: { id: quoteId }, select: { status: true, confirmedAt: true, items: true } })
  if (!quote || !['confirmed', 'converted', 'paid'].includes(quote.status)) return

  const invoices = await prisma.invoice.findMany({ where: { quoteId, status: { not: 'void' } }, select: { id: true } })
  const receipts = await prisma.receipt.findMany({
    where: { status: 'issued', OR: [{ quoteId }, { invoiceId: { in: invoices.map((i) => i.id) } }] },
    select: { amount: true },
  })
  const received = receipts.reduce((sum, r) => sum + r.amount, 0)
  const total = lineItemsTotal(readLineItems(quote.items))
  const next = receipts.length && received >= total ? 'paid' : invoices.length || receipts.length ? 'converted' : 'confirmed'
  if (next !== quote.status) {
    await prisma.quote.update({ where: { id: quoteId }, data: { status: next, ...(!quote.confirmedAt && { confirmedAt: new Date() }) } })
  }
}

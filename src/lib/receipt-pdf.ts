import type { Receipt } from '@prisma/client'
import { prisma } from '@/lib/db'
import { buildReceiptPdf, type ReceiptPaymentMethod } from '@/lib/pdf-docs'
import { readLineItems, type LineItem } from '@/lib/line-items'

/**
 * Builds the PDF for a stored receipt. Line items come from the receipt
 * itself when it has them (standalone receipts), else from what was paid:
 * the invoice, then the quote, then the order.
 */
export async function receiptPdfFromRecord(receipt: Receipt, opts: { withChop?: boolean; language?: 'en' | 'zh' } = {}): Promise<Uint8Array> {
  let items: LineItem[] = readLineItems(receipt.items)
  let quoteNumber: string | null = null
  let invoiceNumber: string | null = null

  if (receipt.invoiceId) {
    const invoice = await prisma.invoice.findUnique({ where: { id: receipt.invoiceId } })
    if (invoice) {
      invoiceNumber = invoice.number
      if (!items.length) items = readLineItems(invoice.items)
    }
  }
  if (receipt.quoteId) {
    const quote = await prisma.quote.findUnique({ where: { id: receipt.quoteId } })
    if (quote) {
      quoteNumber = quote.number
      if (!items.length) items = readLineItems(quote.items)
    }
  }
  if (!items.length && receipt.orderId) {
    const order = await prisma.order.findUnique({ where: { id: receipt.orderId } })
    items = readLineItems(order?.items)
  }
  // A receipt must always state what it covers, even if the source is gone.
  if (!items.length) items = [{ description: receipt.number, qty: 1, unitPrice: receipt.amount }]

  let paymentMethod: string | null = null
  if (receipt.meta) {
    try { paymentMethod = JSON.parse(receipt.meta).paymentMethod ?? null } catch { /* ignore */ }
  }

  return buildReceiptPdf({
    withChop: opts.withChop,
    language: opts.language,
    voided: receipt.status === 'void',
    number: receipt.number,
    clientName: receipt.clientName,
    clientEmail: receipt.clientEmail,
    currency: receipt.currency,
    items,
    notes: null,
    issuedAt: receipt.issuedAt,
    validUntil: null,
    source: receipt.source,
    paymentMethod: (paymentMethod || 'bank') as ReceiptPaymentMethod,
    quoteNumber,
    invoiceNumber,
  })
}

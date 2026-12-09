import type { Invoice } from '@prisma/client'
import { prisma } from '@/lib/db'
import { buildInvoicePdf, type PdfLanguage } from '@/lib/pdf-docs'
import { readLineItems } from '@/lib/line-items'

/** Builds the PDF for a stored invoice — shared by the route and the email. */
export async function invoicePdfFromRecord(
  invoice: Invoice,
  opts: { language?: PdfLanguage; withChop?: boolean } = {},
): Promise<Uint8Array> {
  const quote = invoice.quoteId
    ? await prisma.quote.findUnique({ where: { id: invoice.quoteId }, select: { number: true } })
    : null
  return buildInvoicePdf({
    number: invoice.number,
    clientName: invoice.clientName,
    clientEmail: invoice.clientEmail,
    clientAddress: invoice.clientAddress,
    currency: invoice.currency,
    items: readLineItems(invoice.items),
    notes: invoice.notes,
    issuedAt: invoice.issuedAt,
    dueDate: invoice.dueDate,
    quoteNumber: quote?.number ?? null,
    poNumber: invoice.poNumber,
    language: opts.language,
    paymentMode: invoice.paymentMode,
    withChop: opts.withChop ?? invoice.issuerChop,
    issuer: {
      name: invoice.issuerName,
      title: invoice.issuerTitle,
      signatureUrl: invoice.issuerSignatureUrl,
      signedAt: invoice.issuerSignedAt,
    },
  })
}

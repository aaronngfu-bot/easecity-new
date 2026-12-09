import type { Quote } from '@prisma/client'
import { buildQuotePdf, type PdfLanguage } from '@/lib/pdf-docs'
import { oneMonthAfter } from '@/lib/dates'

/**
 * Builds the PDF for a stored quote — one place for the route handler and
 * the email attachment, so both carry the same issuer, signature and chop.
 */
export function quotePdfFromRecord(
  quote: Quote,
  opts: {
    language?: PdfLanguage
    withChop?: boolean // defaults to the quote's own issuerChop setting
    withClientSignature?: boolean // false for the print-and-sign email copy
  } = {},
): Promise<Uint8Array> {
  const withClientSignature = opts.withClientSignature ?? true
  return buildQuotePdf({
    number: quote.number,
    clientName: quote.clientName,
    clientEmail: quote.clientEmail,
    currency: quote.currency,
    items: JSON.parse(quote.items),
    notes: quote.notes,
    issuedAt: quote.createdAt,
    validUntil: quote.validUntil ?? oneMonthAfter(quote.createdAt),
    language: opts.language,
    paymentMode: quote.paymentMode,
    withChop: opts.withChop ?? quote.issuerChop,
    issuer: {
      name: quote.issuerName,
      title: quote.issuerTitle,
      signatureUrl: quote.issuerSignatureUrl,
      signedAt: quote.issuerSignedAt,
    },
    signature:
      withClientSignature && quote.signaturePng && quote.signerName && quote.signedAt
        ? { pngDataUri: quote.signaturePng, signerName: quote.signerName, signedAt: quote.signedAt }
        : null,
  })
}

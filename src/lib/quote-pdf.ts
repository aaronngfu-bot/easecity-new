import type { Quote } from '@prisma/client'
import { buildQuotePdf, type PdfLanguage } from '@/lib/pdf-docs'
import { oneMonthAfter } from '@/lib/dates'
import { paymentTermsText } from '@/lib/payment-terms'

/** The frozen T&C for this language; '' = the quote was issued without T&C,
 *  undefined = not frozen yet (current terms apply). */
function snapshotText(snapshot: string | null, lang: PdfLanguage): string | undefined {
  if (!snapshot) return undefined
  try {
    const s = JSON.parse(snapshot) as { en?: string; zh?: string }
    const text = lang === 'zh' ? s.zh : s.en
    return typeof text === 'string' ? text : undefined
  } catch {
    return undefined
  }
}

/**
 * Builds the PDF for a stored quote — one place for the route handler and
 * the email attachment, so both carry the same issuer, signature and chop.
 * A quote that has been sent or accepted prints the T&C frozen at that
 * moment, so later edits to the default terms never change it.
 */
export function quotePdfFromRecord(
  quote: Quote,
  opts: {
    language?: PdfLanguage
    withChop?: boolean // defaults to the quote's own issuerChop setting
    withClientSignature?: boolean // false for the print-and-sign email copy
  } = {},
): Promise<Uint8Array> {
  const lang: PdfLanguage = opts.language === 'zh' ? 'zh' : 'en'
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
    language: lang,
    paymentMode: quote.paymentMode,
    paymentTerms: paymentTermsText(quote.paymentTermsKind, quote.paymentTermsCustom, lang),
    acceptedByPo: quote.paymentTermsKind === 'po',
    poNumber: quote.poNumber,
    termsOverride: snapshotText(quote.termsSnapshot, lang),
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

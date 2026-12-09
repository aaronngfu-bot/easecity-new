import { EMAIL_RE } from '@/lib/line-items'

/** Our signatory as edited in the admin panel (quotes and invoices). */
export interface IssuerInput {
  name: string
  email: string
  title: string
  signatureUrl: string | null
  chop: boolean
}

/** Validates the panel input and returns the issuer* columns to write. The
 *  signature image must live on our Blob store — the PDF builder fetches it
 *  server-side. The signing date moves only when the image changes. */
export function issuerColumns(
  input: IssuerInput,
  existing: { issuerSignatureUrl: string | null; issuerSignedAt: Date | null },
) {
  const email = input.email.trim()
  if (email && !EMAIL_RE.test(email)) throw new Error('Invalid email')
  const signatureUrl = input.signatureUrl?.trim() || null
  if (signatureUrl) {
    let host = ''
    try {
      const u = new URL(signatureUrl)
      host = u.protocol === 'https:' ? u.hostname : ''
    } catch { /* invalid */ }
    if (!host.endsWith('.public.blob.vercel-storage.com')) throw new Error('Signature must be uploaded here')
  }
  return {
    issuerName: input.name.trim().slice(0, 120) || null,
    issuerEmail: email.slice(0, 255) || null,
    issuerTitle: input.title.trim().slice(0, 120) || null,
    issuerSignatureUrl: signatureUrl,
    issuerSignedAt: !signatureUrl
      ? null
      : signatureUrl === existing.issuerSignatureUrl
        ? existing.issuerSignedAt
        : new Date(),
    issuerChop: !!input.chop,
  }
}

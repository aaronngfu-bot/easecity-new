'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { getStripe } from '@/lib/stripe'
import { nextDocumentNumber } from '@/lib/doc-numbers'
import { quoteEmailHtml } from '@/lib/commerce-emails'
import { descriptionTitle } from '@/lib/quote-description'
import { oneMonthAfter } from '@/lib/dates'
import { isPaymentTermsKind } from '@/lib/payment-terms'
import { currentTermsSnapshot } from '@/lib/company-details'
import { issuerColumns, type IssuerInput } from '@/lib/doc-issuer'
import { recordEvent, staffActor } from '@/lib/doc-events'
import type { Language } from '@/i18n/translations'
import { DOCS_EMAIL_FROM, siteUrl } from '@/lib/site-url'
import { detailToken, isSentChannel, isStaffAcceptanceMethod } from '@/lib/quote-acceptance'

/**
 * Quote server actions. Admin side: create/update/send/cancel. Customer
 * side: confirm by quoteToken (magic link, no login) — confirming creates
 * the Order; when paymentMode is stripe it also returns a Checkout URL.
 */

export interface QuoteItemInput {
  description: string
  qty: number
  unitPrice: number // smallest currency unit
}

async function assertAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    throw new Error('Unauthorized')
  }
  return session
}

function parseItems(raw: unknown): QuoteItemInput[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('Quote needs at least one line item')
  return raw.map((it) => {
    const { description, qty, unitPrice } = it as Record<string, unknown>
    if (typeof description !== 'string' || !description.trim()) throw new Error('Item description required')
    const q = Number(qty)
    const p = Number(unitPrice)
    if (!Number.isFinite(q) || q < 1 || q > 100000) throw new Error('Invalid quantity')
    if (!Number.isFinite(p) || p < 0) throw new Error('Invalid unit price')
    // First line = item title, further lines = details (see quote-description).
    return { description: description.trim().slice(0, 1500), qty: Math.round(q), unitPrice: Math.round(p) }
  })
}

function quoteTotalCents(items: QuoteItemInput[]): number {
  return items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0)
}

function formatMoney(cents: number, currency: string): string {
  return (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function siteBase(): string {
  return siteUrl()
}

function paymentTermsColumns(input: { paymentTermsKind?: string; paymentTermsCustom?: string }) {
  const kind = isPaymentTermsKind(input.paymentTermsKind) ? input.paymentTermsKind : 'standard'
  const custom = input.paymentTermsCustom?.trim().slice(0, 600) || null
  if (kind === 'custom' && !custom) throw new Error('Enter the custom payment terms')
  return { paymentTermsKind: kind, paymentTermsCustom: kind === 'custom' ? custom : null }
}

/** Freezes the T&C on a quote the first time it is sent or accepted. */
async function freezeTerms(id: string) {
  await prisma.quote.updateMany({ where: { id, termsSnapshot: null }, data: { termsSnapshot: await currentTermsSnapshot() } })
}

/* ─── Admin actions ─────────────────────────────────────────────────────── */

export async function createQuote(input: {
  clientName: string
  clientEmail?: string
  clientPhone?: string
  language?: Language
  currency?: string
  items: QuoteItemInput[]
  notes?: string
  validUntil?: string // ISO date string
  paymentMode?: 'none' | 'stripe'
  paymentTermsKind?: string
  paymentTermsCustom?: string
  sessionId?: string // support-session provenance
}) {
  const session = await assertAdmin()
  const items = parseItems(input.items)
  if (!input.clientName?.trim()) throw new Error('Client name required')
  if (input.clientEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.clientEmail)) {
    throw new Error('Invalid client email')
  }

  const number = await nextDocumentNumber('QUO')
  const quote = await prisma.quote.create({
    data: {
      number,
      clientName: input.clientName.trim().slice(0, 200),
      clientEmail: input.clientEmail?.trim().slice(0, 255) || null,
      clientPhone: input.clientPhone?.trim().slice(0, 60) || null,
      language: input.language || 'en',
      currency: (input.currency || 'hkd').toLowerCase().slice(0, 8),
      items: JSON.stringify(items),
      notes: input.notes?.slice(0, 4000) || null,
      validUntil: input.validUntil ? new Date(input.validUntil) : oneMonthAfter(new Date()),
      paymentMode: input.paymentMode === 'stripe' ? 'stripe' : 'none',
      ...paymentTermsColumns(input),
      sessionId: input.sessionId || null,
      quoteToken: randomBytes(24).toString('base64url'),
    },
  })
  await recordEvent('quote', quote.id, 'created', staffActor(session), input.sessionId ? 'From a support chat' : null)
  revalidatePath('/admin/quotes')
  return { id: quote.id, number: quote.number }
}

/** Field names an edit touched, for the activity log. */
const QUOTE_FIELD_LABELS: Record<string, string> = {
  clientName: 'client name', clientEmail: 'client email', clientPhone: 'phone', language: 'language',
  currency: 'currency', items: 'line items', notes: 'notes', validUntil: 'valid until',
  paymentMode: 'payment method', paymentTermsKind: 'payment terms', paymentTermsCustom: 'payment terms',
}

export async function updateQuote(id: string, input: {
  clientName?: string
  clientEmail?: string
  clientPhone?: string
  language?: Language
  currency?: string
  items?: QuoteItemInput[]
  notes?: string
  validUntil?: string
  paymentMode?: 'none' | 'stripe'
  paymentTermsKind?: string
  paymentTermsCustom?: string
}) {
  const session = await assertAdmin()
  const existing = await prisma.quote.findUnique({ where: { id } })
  if (!existing) throw new Error('Quote not found')
  if (['confirmed', 'converted', 'paid', 'cancelled'].includes(existing.status)) {
    throw new Error('Quote is locked after confirmation')
  }

  const data: Record<string, unknown> = {}
  if (input.clientName !== undefined) data.clientName = input.clientName.trim().slice(0, 200)
  if (input.clientEmail !== undefined) data.clientEmail = input.clientEmail?.trim().slice(0, 255) || null
  if (input.clientPhone !== undefined) data.clientPhone = input.clientPhone?.trim().slice(0, 60) || null
  if (input.language !== undefined) data.language = input.language
  if (input.currency !== undefined) data.currency = input.currency.toLowerCase().slice(0, 8)
  if (input.items !== undefined) data.items = JSON.stringify(parseItems(input.items))
  if (input.notes !== undefined) data.notes = input.notes?.slice(0, 4000) || null
  if (input.validUntil !== undefined) data.validUntil = input.validUntil ? new Date(input.validUntil) : null
  if (input.paymentMode !== undefined) data.paymentMode = input.paymentMode === 'stripe' ? 'stripe' : 'none'
  if (input.paymentTermsKind !== undefined) Object.assign(data, paymentTermsColumns(input))

  const changed = Object.keys(data).filter((k) => {
    const before = (existing as Record<string, unknown>)[k]
    const after = data[k]
    return (before instanceof Date ? before.toISOString() : before ?? null) !== (after instanceof Date ? after.toISOString() : after ?? null)
  })
  await prisma.quote.update({ where: { id }, data })
  if (changed.length) {
    const labels = Array.from(new Set(changed.map((k) => QUOTE_FIELD_LABELS[k] ?? k)))
    await recordEvent('quote', id, 'updated', staffActor(session), `Changed ${labels.join(', ')}`)
  }
  revalidatePath('/admin/quotes')
  return { ok: true }
}

/** Our signatory on the PDF. Editable at any status: countersigning after
 *  the client has signed is the normal order of events. */
export async function updateQuoteIssuer(id: string, input: IssuerInput) {
  const session = await assertAdmin()
  const existing = await prisma.quote.findUnique({ where: { id } })
  if (!existing) throw new Error('Quote not found')
  await prisma.quote.update({ where: { id }, data: issuerColumns(input, existing) })
  await recordEvent('quote', id, 'issuer_updated', staffActor(session),
    [input.name && `Signatory ${input.name}`, input.signatureUrl && 'signature image', input.chop && 'company chop'].filter(Boolean).join(' · ') || null)
  revalidatePath(`/admin/quotes/${id}`)
  return { ok: true }
}

/** Permanently deletes a quote. Orders and invoices made from it stay and
 *  simply lose the link; receipts keep their own copy of what was paid. */
export async function deleteQuote(id: string) {
  await assertAdmin()
  const quote = await prisma.quote.findUnique({ where: { id }, select: { items: true } })
  if (!quote) throw new Error('Quote not found')
  await prisma.order.updateMany({ where: { quoteId: id }, data: { quoteId: null } })
  await prisma.invoice.updateMany({ where: { quoteId: id }, data: { quoteId: null } })
  await prisma.receipt.updateMany({ where: { quoteId: id, items: null, invoiceId: null }, data: { items: quote.items } })
  await prisma.receipt.updateMany({ where: { quoteId: id }, data: { quoteId: null } })
  await prisma.quote.delete({ where: { id } })
  revalidatePath('/admin/quotes')
  return { ok: true }
}

/** Marks the quote sent and emails the client: PDF attachment (print-and-sign
 * copy with blank signature block) + the magic link for online signing. */
export async function sendQuote(id: string) {
  const session = await assertAdmin()
  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote) throw new Error('Quote not found')
  if (!quote.clientEmail) throw new Error('Quote has no client email — copy the link manually')
  if (['cancelled', 'converted', 'paid'].includes(quote.status)) throw new Error('Quote can no longer be sent')

  const url = `${siteBase()}/quote/${quote.id}?token=${encodeURIComponent(quote.quoteToken)}`
  const items: QuoteItemInput[] = JSON.parse(quote.items)
  const totalCents = quoteTotalCents(items)

  const { subject, html } = quoteEmailHtml({
    quoteUrl: url,
    hasAttachment: true,
    language: (quote.language || 'en') as Language,
    number: quote.number,
    clientName: quote.clientName,
    items: items.map((it) => ({
      description: descriptionTitle(it.description),
      qty: it.qty,
      lineTotal: formatMoney(it.qty * it.unitPrice, quote.currency),
    })),
    total: formatMoney(totalCents, quote.currency),
    currency: quote.currency,
    validUntil: quote.validUntil ? quote.validUntil.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null,
    notes: quote.notes,
  })

  // The T&C are frozen before the PDF is built, so the attachment and every
  // later download carry the same version.
  if (!quote.termsSnapshot) {
    await freezeTerms(id)
    quote.termsSnapshot = (await prisma.quote.findUnique({ where: { id }, select: { termsSnapshot: true } }))?.termsSnapshot ?? null
  }

  if (process.env.RESEND_API_KEY) {
    const { Resend } = await import('resend')
    const { quotePdfFromRecord } = await import('@/lib/quote-pdf')
    const resend = new Resend(process.env.RESEND_API_KEY)
    const fromEmail = DOCS_EMAIL_FROM

    // Print-and-sign copy: client signature block blank; our signatory and
    // chop as issued. PDFs are English-only by default.
    const pdfBytes = await quotePdfFromRecord(quote, { withClientSignature: false })

    const sent = await resend.emails.send({
      from: fromEmail,
      to: [quote.clientEmail],
      // The client's reply goes to the colleague handling this quote.
      ...(quote.issuerEmail && { replyTo: quote.issuerEmail }),
      subject,
      html,
      attachments: [
        {
          filename: `${quote.number}.pdf`,
          content: Buffer.from(pdfBytes).toString('base64'),
        },
      ],
    })
    if (sent.error) throw new Error(`Email failed: ${sent.error.message}`)
  }

  await prisma.quote.update({ where: { id }, data: { status: quote.status === 'draft' ? 'sent' : quote.status } })
  await recordEvent('quote', id, 'sent', staffActor(session),
    process.env.RESEND_API_KEY ? `Emailed to ${quote.clientEmail}` : `Marked sent — email not configured, link only (${quote.clientEmail})`)
  revalidatePath('/admin/quotes')
  return { ok: true, url }
}

/** The client's current link, without changing it (copy / open). */
export async function quoteLink(id: string) {
  await assertAdmin()
  const quote = await prisma.quote.findUnique({ where: { id }, select: { quoteToken: true } })
  if (!quote) throw new Error('Quote not found')
  return { url: `${siteBase()}/quote/${id}?token=${encodeURIComponent(quote.quoteToken)}` }
}

/** Records acceptance by purchase order (T&C clause 2): the client's PO
 *  states our quotation number and matches scope, price and payment terms,
 *  so no signed quotation is needed. The caller confirms that match; a PO
 *  that differs must be agreed in writing first and is not recorded here. */
export async function recordQuotePo(id: string, input: { poNumber: string; matches: boolean }) {
  const session = await assertAdmin()
  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote) throw new Error('Quote not found')
  const poNumber = input.poNumber.trim().slice(0, 80)
  if (!poNumber) throw new Error('Enter the PO number')
  if (!input.matches) {
    throw new Error('Only record a PO that matches this quotation — agree any difference in writing first')
  }
  if (['cancelled', 'paid'].includes(quote.status)) throw new Error('Quote is no longer open')
  await freezeTerms(id)
  await prisma.quote.update({
    where: { id },
    data: {
      poNumber,
      ...(['draft', 'sent'].includes(quote.status) && { status: 'confirmed', confirmedAt: new Date(), acceptedVia: 'po' }),
    },
  })
  await prisma.invoice.updateMany({ where: { quoteId: id, poNumber: null }, data: { poNumber } })
  await recordEvent('quote', id, 'po_recorded', staffActor(session),
    `PO ${poNumber}${quote.poNumber && quote.poNumber !== poNumber ? ` (was ${quote.poNumber})` : ''} — number, scope, amount and payment terms checked`)
  revalidatePath('/admin/quotes')
  revalidatePath(`/admin/quotes/${id}`)
  return { ok: true }
}

export async function cancelQuote(id: string) {
  const session = await assertAdmin()
  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote) throw new Error('Quote not found')
  if (['paid', 'converted'].includes(quote.status)) throw new Error('Quote already paid')
  await prisma.quote.update({ where: { id }, data: { status: 'cancelled' } })
  await recordEvent('quote', id, 'cancelled', staffActor(session), `Was ${quote.status}`)
  revalidatePath('/admin/quotes')
  return { ok: true }
}

/* ─── Status changes by staff ───────────────────────────────────────────── *
 * For quotes handled outside the system email and the client link: handed
 * over on WhatsApp or in person, accepted on a signed paper copy, by
 * payment, email, message or phone. Results carry an error code (shown
 * translated) instead of throwing — production hides thrown messages.   */

export type QuoteStatusResult = { ok: true } | { ok: false; error: string }

class QuoteStatusError extends Error {}
const refuse = (code: string): never => {
  throw new QuoteStatusError(code)
}

async function staffStatusChange(fn: (session: Awaited<ReturnType<typeof assertAdmin>>) => Promise<void>): Promise<QuoteStatusResult> {
  try {
    const session = await assertAdmin()
    await fn(session)
    return { ok: true }
  } catch (e) {
    if (e instanceof QuoteStatusError) return { ok: false, error: e.message }
    console.error('[quotes] status change failed', e)
    return { ok: false, error: 'FAILED' }
  }
}

function revalidateQuote(id: string) {
  revalidatePath('/admin/quotes')
  revalidatePath(`/admin/quotes/${id}`)
}

/** Draft → Sent without the system email (WhatsApp, own email, in person).
 *  Freezes the T&C exactly as sending by email does. */
export async function markQuoteSent(id: string, channel: string) {
  return staffStatusChange(async (session) => {
    if (!isSentChannel(channel)) refuse('INVALID')
    const quote = (await prisma.quote.findUnique({ where: { id } })) ?? refuse('NOT_FOUND')
    if (quote.status !== 'draft') refuse('NOT_DRAFT')
    await freezeTerms(id)
    await prisma.quote.update({ where: { id }, data: { status: 'sent' } })
    await recordEvent('quote', id, 'marked_sent', staffActor(session), detailToken(`ch.${channel}`))
    revalidateQuote(id)
  })
}

/** Records an acceptance that happened outside the client link — signed
 *  paper copy, payment, email, message, phone. Works on an expired quote
 *  too (a late acceptance the company agreed to). Does not create an
 *  order: the next step is an invoice, as with a PO. */
export async function recordQuoteAcceptance(id: string, input: {
  via: string
  acceptedOn?: string // YYYY-MM-DD, Hong Kong date; default today
  acceptedBy?: string
  note?: string
  file?: { url: string; name: string } | null
}) {
  return staffStatusChange(async (session) => {
    if (!isStaffAcceptanceMethod(input.via)) refuse('INVALID')
    const quote = (await prisma.quote.findUnique({ where: { id } })) ?? refuse('NOT_FOUND')
    if (!['draft', 'sent'].includes(quote.status)) refuse('NOT_OPEN')

    let acceptedAt = new Date()
    if (input.acceptedOn) {
      const d = new Date(`${input.acceptedOn}T12:00:00+08:00`)
      if (Number.isNaN(d.getTime())) refuse('INVALID_DATE')
      if (d.getTime() > Date.now() + 864e5) refuse('FUTURE_DATE')
      acceptedAt = d
    }
    const fileUrl = input.file?.url && /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//.test(input.file.url) ? input.file.url : null
    const acceptedBy = input.acceptedBy?.trim().slice(0, 160) || null
    const note = input.note?.trim().slice(0, 1000) || null

    await freezeTerms(id)
    await prisma.quote.update({
      where: { id },
      data: {
        status: 'confirmed',
        confirmedAt: acceptedAt,
        acceptedVia: input.via,
        acceptedBy,
        acceptanceNote: note,
        ...(fileUrl && { acceptanceFileUrl: fileUrl, acceptanceFileName: input.file!.name.slice(0, 200) }),
      },
    })
    await recordEvent('quote', id, 'accepted', staffActor(session),
      detailToken(`via.${input.via}`, [acceptedBy, note].filter(Boolean).join(' · ')))
    revalidateQuote(id)
  })
}

/** Accepted → back to Sent (or Draft if it never went out), for an
 *  acceptance recorded by mistake. Refused once anything was billed or
 *  paid against it; unpaid orders created by the acceptance are cancelled. */
export async function undoQuoteAcceptance(id: string, reason: string) {
  return staffStatusChange(async (session) => {
    const quote = (await prisma.quote.findUnique({ where: { id } })) ?? refuse('NOT_FOUND')
    if (quote.status !== 'confirmed') refuse('NOT_ACCEPTED')
    if (!reason.trim()) refuse('REASON_REQUIRED')
    const invoices = await prisma.invoice.findMany({ where: { quoteId: id, status: { not: 'void' } }, select: { id: true } })
    if (invoices.length) refuse('HAS_INVOICE')
    const receipts = await prisma.receipt.count({ where: { quoteId: id, status: 'issued' } })
    if (receipts) refuse('HAS_RECEIPT')
    const orders = await prisma.order.findMany({ where: { quoteId: id }, select: { id: true, status: true } })
    if (orders.some((o) => ['paid', 'fulfilled', 'completed'].includes(o.status))) refuse('HAS_PAID_ORDER')

    const unpaid = orders.filter((o) => ['created', 'pending_payment'].includes(o.status))
    for (const o of unpaid) {
      await prisma.order.update({ where: { id: o.id }, data: { status: 'cancelled' } })
      await recordEvent('order', o.id, 'status', staffActor(session), 'pending_payment → cancelled (quote acceptance undone)')
    }
    if (quote.stripeSessionId) {
      await getStripe().checkout.sessions.expire(quote.stripeSessionId).catch(() => {})
    }
    const wasSent = await prisma.docEvent.count({ where: { docType: 'quote', docId: id, action: { in: ['sent', 'marked_sent'] } } })
    await prisma.quote.update({
      where: { id },
      data: {
        status: wasSent ? 'sent' : 'draft',
        confirmedAt: null, acceptedVia: null, acceptedBy: null, acceptanceNote: null,
        acceptanceFileUrl: null, acceptanceFileName: null,
        signedAt: null, signerName: null, signaturePng: null, stripeSessionId: null,
        ...(quote.acceptedVia === 'po' && { poNumber: null }),
      },
    })
    await recordEvent('quote', id, 'acceptance_undone', staffActor(session),
      [reason.trim().slice(0, 300), unpaid.length ? `${unpaid.length} unpaid order(s) cancelled` : null].filter(Boolean).join(' · '))
    revalidateQuote(id)
  })
}

/** Cancelled → open again (Sent if it had gone out, else Draft). */
export async function reopenQuote(id: string) {
  return staffStatusChange(async (session) => {
    const quote = (await prisma.quote.findUnique({ where: { id } })) ?? refuse('NOT_FOUND')
    if (quote.status !== 'cancelled') refuse('NOT_CANCELLED')
    const wasSent = await prisma.docEvent.count({ where: { docType: 'quote', docId: id, action: { in: ['sent', 'marked_sent'] } } })
    const expired = quote.validUntil && quote.validUntil < new Date()
    await prisma.quote.update({
      where: { id },
      data: { status: wasSent ? 'sent' : 'draft', ...(expired && { validUntil: oneMonthAfter(new Date()) }) },
    })
    await recordEvent('quote', id, 'reopened', staffActor(session), expired ? detailToken('extended') : null)
    revalidateQuote(id)
  })
}

/** Expired (or about to) → valid for one more month from today. */
export async function extendQuote(id: string) {
  return staffStatusChange(async (session) => {
    const quote = (await prisma.quote.findUnique({ where: { id } })) ?? refuse('NOT_FOUND')
    if (!['draft', 'sent'].includes(quote.status)) refuse('NOT_OPEN')
    const validUntil = oneMonthAfter(new Date())
    await prisma.quote.update({ where: { id }, data: { validUntil } })
    await recordEvent('quote', id, 'updated', staffActor(session), detailToken('extended', validUntil.toISOString().slice(0, 10)))
    revalidateQuote(id)
  })
}

/** Regenerates the client token (revokes the old link) and returns the new URL. */
export async function regenerateQuoteLink(id: string) {
  const session = await assertAdmin()
  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote) throw new Error('Quote not found')
  const quoteToken = randomBytes(24).toString('base64url')
  await prisma.quote.update({ where: { id }, data: { quoteToken } })
  await recordEvent('quote', id, 'link_reset', staffActor(session), 'Old client link revoked')
  revalidatePath('/admin/quotes')
  return { url: `${siteBase()}/quote/${id}?token=${encodeURIComponent(quoteToken)}` }
}

/* ─── Customer action (magic-link, no login) ────────────────────────────── */

/**
 * Confirms a quote via its public token. Creates the Order linked to the
 * quote. `signature` (optional hand-drawn PNG data URI + signer name) turns
 * the confirmation into a signed acceptance — stored on the quote and baked
 * into the generated PDF. Stripe-mode quotes get a Checkout URL back;
 * none-mode quotes are recorded for offline settlement. Auth optional:
 * callers holding the token from the email/dashboard can confirm without
 * logging in.
 */
export async function confirmQuote(id: string, token: string, signature?: {
  pngDataUri: string
  signerName: string
  signerTitle?: string
}) {
  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote || quote.quoteToken !== token) throw new Error('Invalid quote link')
  if (['cancelled', 'converted', 'paid'].includes(quote.status)) {
    throw new Error('Quote is no longer confirmable')
  }
  const viewer = await getServerSession(authOptions)
  if (viewer?.user?.role && isAdmin(viewer.user.role)) {
    throw new Error('Staff cannot accept in the client’s name — record the acceptance in the admin console')
  }
  const expired = quote.validUntil && quote.validUntil < new Date()
  if (expired) throw new Error('Quote has expired')

  // Validate signature payload early. signerTitle is optional — for B2B
  // quotes it records the capacity in which the person signs (誰代表公司簽).
  let sig: { pngDataUri: string; signerName: string; signerTitle?: string } | null = null
  if (signature?.pngDataUri) {
    if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature.pngDataUri)) {
      throw new Error('Invalid signature image')
    }
    if (signature.pngDataUri.length > 400_000) throw new Error('Signature image too large')
    const name = signature.signerName?.trim()
    if (!name) throw new Error('Signer name required')
    const title = signature.signerTitle?.trim()
    sig = { pngDataUri: signature.pngDataUri, signerName: name.slice(0, 120), ...(title && { signerTitle: title.slice(0, 120) }) }
  }

  // Already confirmed before → return existing checkout if stripe mode.
  if (quote.status === 'confirmed' && quote.paymentMode === 'stripe' && quote.stripeSessionId) {
    const stripe = getStripe()
    const session = await stripe.checkout.sessions.retrieve(quote.stripeSessionId)
    if (session.url) return { status: 'stripe_redirect', url: session.url }
    throw new Error('Payment session expired — ask us to re-send the payment link')
  }
  if (quote.status === 'confirmed') return { status: 'already_confirmed' }

  const items: QuoteItemInput[] = JSON.parse(quote.items)
  const totalCents = quoteTotalCents(items)

  // Find a matching site account by email (order ownership; optional).
  const user = quote.clientEmail
    ? await prisma.user.findUnique({ where: { email: quote.clientEmail }, select: { id: true } })
    : null

  // 1. Order (quotes without a site account get one owned by the first admin —
  //    kept out of the customer dashboard flows; metadata records the truth).
  let ownerId = user?.id
  if (!ownerId) {
    const admin = await prisma.user.findFirst({
      where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    })
    ownerId = admin?.id
  }
  if (!ownerId) throw new Error('No user available to own the order')

  const order = await prisma.order.create({
    data: {
      userId: ownerId,
      status: 'pending_payment',
      amount: totalCents,
      currency: quote.currency,
      items: JSON.stringify(items.map((it) => ({ description: it.description, quantity: it.qty, unitPrice: it.unitPrice }))),
      metadata: JSON.stringify({ quoteId: quote.id, quoteNumber: quote.number, source: 'quote' }),
      quoteId: quote.id,
    },
  })

  await freezeTerms(quote.id)
  await prisma.quote.update({
    where: { id: quote.id },
    data: {
      status: 'confirmed',
      confirmedAt: new Date(),
      acceptedVia: 'online',
      acceptedBy: sig?.signerName ?? null,
      ...(sig && {
        signedAt: new Date(),
        signerName: sig.signerTitle ? `${sig.signerName}（${sig.signerTitle}）` : sig.signerName,
        signaturePng: sig.pngDataUri,
      }),
    },
  })
  await recordEvent('quote', quote.id, 'confirmed', { name: sig?.signerName || quote.clientName },
    sig ? `Signed online by ${sig.signerName}${sig.signerTitle ? ` (${sig.signerTitle})` : ''}` : 'Confirmed online without a signature')

  // 2. Stripe Checkout for pay-now quotes.
  if (quote.paymentMode === 'stripe') {
    const stripe = getStripe()
    const baseUrl = siteBase()
    const checkout = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: items.map((it) => ({
        quantity: it.qty,
        price_data: {
          currency: quote.currency,
          unit_amount: it.unitPrice,
          product_data: { name: descriptionTitle(it.description).slice(0, 200) },
        },
      })),
      success_url: `${baseUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/quote/${quote.id}?token=${encodeURIComponent(token)}&payment=cancelled`,
      metadata: {
        orderId: order.id,
        quoteId: quote.id,
        source: 'quote',
      },
    })
    await prisma.quote.update({ where: { id: quote.id }, data: { stripeSessionId: checkout.id } })
    if (!checkout.url) throw new Error('Could not create payment session')
    revalidatePath(`/quote/${quote.id}`)
    return { status: 'stripe_redirect', url: checkout.url, orderId: order.id }
  }

  revalidatePath('/admin/quotes')
  return { status: 'confirmed_offline', orderId: order.id, signed: !!sig }
}

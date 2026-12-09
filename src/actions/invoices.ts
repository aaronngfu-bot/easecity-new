'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { nextDocumentNumber } from '@/lib/doc-numbers'
import { EMAIL_RE, formatMoney, lineItemsTotal, parseLineItems, readLineItems, type LineItem } from '@/lib/line-items'
import { issuerColumns, type IssuerInput } from '@/lib/doc-issuer'
import { invoiceEmailHtml } from '@/lib/commerce-emails'
import { invoiceDueDays } from '@/lib/payment-terms'
import { recordEvent, staffActor } from '@/lib/doc-events'
import type { Language } from '@/i18n/translations'
import { DOCS_EMAIL_FROM, siteUrl } from '@/lib/site-url'
import { detailToken, isSentChannel } from '@/lib/quote-acceptance'
import { syncQuoteStatus } from '@/lib/quote-status-sync'

/**
 * Invoice server actions (admin). An invoice is what a client pays against
 * when they accept a quote without signing it: work is delivered, the
 * invoice goes out, payment arrives, a receipt is issued from the invoice.
 */

async function assertAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) throw new Error('Unauthorized')
  return session
}

function siteBase(): string {
  return siteUrl()
}

export interface InvoiceInput {
  clientName: string
  clientEmail?: string
  clientAddress?: string
  language?: Language
  currency?: string
  items: LineItem[]
  notes?: string
  issuedAt?: string // ISO date
  dueDate?: string // ISO date
  poNumber?: string // client's purchase order number, printed on the invoice
  paymentMode?: 'none' | 'stripe'
}

function invoiceColumns(input: InvoiceInput) {
  if (!input.clientName?.trim()) throw new Error('Client name required')
  const clientEmail = input.clientEmail?.trim() || null
  if (clientEmail && !EMAIL_RE.test(clientEmail)) throw new Error('Invalid client email')
  return {
    clientName: input.clientName.trim().slice(0, 200),
    clientEmail: clientEmail?.slice(0, 255) ?? null,
    clientAddress: input.clientAddress?.trim().slice(0, 500) || null,
    language: input.language || 'en',
    currency: (input.currency || 'hkd').toLowerCase().slice(0, 8),
    items: JSON.stringify(parseLineItems(input.items)),
    notes: input.notes?.trim().slice(0, 4000) || null,
    ...(input.issuedAt && { issuedAt: new Date(input.issuedAt) }),
    dueDate: input.dueDate ? new Date(input.dueDate) : null,
    poNumber: input.poNumber?.trim().slice(0, 80) || null,
    paymentMode: input.paymentMode === 'stripe' ? 'stripe' : 'none',
  }
}

/** Due date from the source quote's Payment Terms (PO clients: 30 days). */
function defaultDueDate(paymentTermsKind = 'standard'): Date {
  return new Date(Date.now() + invoiceDueDays(paymentTermsKind) * 864e5)
}

export async function createInvoice(input: InvoiceInput) {
  const session = await assertAdmin()
  const invoice = await prisma.invoice.create({
    data: {
      ...invoiceColumns(input),
      number: await nextDocumentNumber('INV'),
      accessToken: randomBytes(24).toString('base64url'),
    },
  })
  await recordEvent('invoice', invoice.id, 'created', staffActor(session), null)
  revalidatePath('/admin/invoices')
  return { id: invoice.id, number: invoice.number }
}

/** New invoice pre-filled from a quote or an order (client, items, currency,
 *  signatory). A quote billed this way is marked converted. */
export async function createInvoiceFrom(source: { quoteId?: string; orderId?: string }) {
  const session = await assertAdmin()
  const actor = staffActor(session)
  const number = await nextDocumentNumber('INV')
  const base = { number, accessToken: randomBytes(24).toString('base64url'), dueDate: defaultDueDate() }

  if (source.quoteId) {
    const quote = await prisma.quote.findUnique({ where: { id: source.quoteId } })
    if (!quote) throw new Error('Quote not found')
    const invoice = await prisma.invoice.create({
      data: {
        ...base,
        dueDate: defaultDueDate(quote.paymentTermsKind),
        poNumber: quote.poNumber,
        quoteId: quote.id,
        clientName: quote.clientName,
        clientEmail: quote.clientEmail,
        language: quote.language,
        currency: quote.currency,
        items: quote.items,
        paymentMode: quote.paymentMode,
        issuerName: quote.issuerName,
        issuerEmail: quote.issuerEmail,
        issuerTitle: quote.issuerTitle,
        issuerSignatureUrl: quote.issuerSignatureUrl,
        issuerSignedAt: quote.issuerSignatureUrl ? new Date() : null,
        issuerChop: quote.issuerChop,
      },
    })
    if (['draft', 'sent', 'confirmed'].includes(quote.status)) {
      await prisma.quote.update({ where: { id: quote.id }, data: { status: 'converted' } })
    }
    await recordEvent('invoice', invoice.id, 'created', actor, `From quotation ${quote.number}`)
    await recordEvent('quote', quote.id, 'invoiced', actor, `Invoice ${invoice.number}`)
    revalidatePath('/admin/quotes')
    revalidatePath('/admin/invoices')
    return { id: invoice.id, number: invoice.number }
  }

  if (source.orderId) {
    const order = await prisma.order.findUnique({ where: { id: source.orderId }, include: { user: { select: { name: true, email: true } } } })
    if (!order) throw new Error('Order not found')
    const meta = (() => { try { return JSON.parse(order.metadata || '{}') } catch { return {} } })() as { clientName?: string; clientEmail?: string }
    const items = readLineItems(order.items)
    const fromQuote = order.quoteId
      ? await prisma.quote.findUnique({ where: { id: order.quoteId }, select: { paymentTermsKind: true, poNumber: true } })
      : null
    const invoice = await prisma.invoice.create({
      data: {
        ...base,
        ...(fromQuote && { dueDate: defaultDueDate(fromQuote.paymentTermsKind), poNumber: fromQuote.poNumber }),
        orderId: order.id,
        quoteId: order.quoteId,
        clientName: meta.clientName || order.user.name || order.user.email,
        clientEmail: meta.clientEmail || order.user.email,
        currency: order.currency,
        items: JSON.stringify(items.length ? items : [{ description: 'Order', qty: 1, unitPrice: order.amount }]),
      },
    })
    await recordEvent('invoice', invoice.id, 'created', actor, 'From an order')
    await recordEvent('order', order.id, 'invoiced', actor, `Invoice ${invoice.number}`)
    revalidatePath('/admin/invoices')
    return { id: invoice.id, number: invoice.number }
  }

  throw new Error('A quote or order is required')
}

export async function updateInvoice(id: string, input: InvoiceInput) {
  const session = await assertAdmin()
  const existing = await prisma.invoice.findUnique({ where: { id } })
  if (!existing) throw new Error('Invoice not found')
  if (existing.status === 'paid') throw new Error('Invoice is paid — issue a new one instead')
  await prisma.invoice.update({ where: { id }, data: invoiceColumns(input) })
  await recordEvent('invoice', id, 'updated', staffActor(session), 'Invoice details saved')
  revalidatePath('/admin/invoices')
  revalidatePath(`/admin/invoices/${id}`)
  return { ok: true }
}

export async function updateInvoiceIssuer(id: string, input: IssuerInput) {
  const session = await assertAdmin()
  const existing = await prisma.invoice.findUnique({ where: { id } })
  if (!existing) throw new Error('Invoice not found')
  await prisma.invoice.update({ where: { id }, data: issuerColumns(input, existing) })
  await recordEvent('invoice', id, 'issuer_updated', staffActor(session), input.name ? `Signatory ${input.name}` : null)
  revalidatePath(`/admin/invoices/${id}`)
  return { ok: true }
}

/** Emails the invoice PDF (attached) plus a download link; marks it sent. */
export async function sendInvoice(id: string) {
  const session = await assertAdmin()
  const invoice = await prisma.invoice.findUnique({ where: { id } })
  if (!invoice) throw new Error('Invoice not found')
  if (!invoice.clientEmail) throw new Error('Invoice has no client email — copy the link instead')
  if (invoice.status === 'void') throw new Error('Invoice is void')

  const url = `${siteBase()}/api/invoice/${invoice.id}/pdf?token=${encodeURIComponent(invoice.accessToken)}`
  const language = (invoice.language || 'en') as Language
  const { subject, html } = invoiceEmailHtml({
    invoiceUrl: url,
    language,
    number: invoice.number,
    clientName: invoice.clientName,
    total: formatMoney(lineItemsTotal(readLineItems(invoice.items))),
    currency: invoice.currency,
    dueDate: invoice.dueDate
      ? invoice.dueDate.toLocaleDateString(language === 'en' ? 'en-GB' : 'zh-HK', { day: 'numeric', month: 'short', year: 'numeric' })
      : null,
  })

  if (process.env.RESEND_API_KEY) {
    const { Resend } = await import('resend')
    const { invoicePdfFromRecord } = await import('@/lib/invoice-pdf')
    const resend = new Resend(process.env.RESEND_API_KEY)
    const fromEmail = DOCS_EMAIL_FROM
    const pdf = await invoicePdfFromRecord(invoice, { language: language === 'en' ? 'en' : 'zh' })
    const sent = await resend.emails.send({
      from: fromEmail,
      to: [invoice.clientEmail],
      ...(invoice.issuerEmail && { replyTo: invoice.issuerEmail }),
      subject,
      html,
      attachments: [{ filename: `${invoice.number}.pdf`, content: Buffer.from(pdf).toString('base64') }],
    })
    if (sent.error) throw new Error(`Email failed: ${sent.error.message}`)
  }

  if (invoice.status === 'draft') await prisma.invoice.update({ where: { id }, data: { status: 'sent' } })
  await recordEvent('invoice', id, 'sent', staffActor(session),
    process.env.RESEND_API_KEY ? `Emailed to ${invoice.clientEmail}` : `Marked sent — email not configured (${invoice.clientEmail})`)
  revalidatePath('/admin/invoices')
  return { ok: true, url }
}

/** Voids an unpaid invoice — it stays on record (numbering has no gaps to
 *  explain) but is no longer payable. Prefer this to deleting a sent invoice. */
export async function voidInvoice(id: string) {
  const session = await assertAdmin()
  const invoice = await prisma.invoice.findUnique({ where: { id }, select: { status: true, quoteId: true } })
  if (!invoice) throw new Error('Invoice not found')
  if (invoice.status === 'paid') throw new Error('A paid invoice cannot be voided — delete its receipt first')
  await prisma.invoice.update({ where: { id }, data: { status: 'void' } })
  await recordEvent('invoice', id, 'voided', staffActor(session), `Was ${invoice.status}`)
  await syncQuoteStatus(invoice.quoteId)
  revalidatePath('/admin/invoices')
  revalidatePath(`/admin/invoices/${id}`)
  return { ok: true }
}

export type InvoiceStatusResult = { ok: true } | { ok: false; error: string }

/** Draft → Sent without the system email (WhatsApp, own email, by hand). */
export async function markInvoiceSent(id: string, channel: string): Promise<InvoiceStatusResult> {
  const session = await assertAdmin()
  if (!isSentChannel(channel)) return { ok: false, error: 'INVALID' }
  const invoice = await prisma.invoice.findUnique({ where: { id }, select: { status: true } })
  if (!invoice) return { ok: false, error: 'NOT_FOUND' }
  if (invoice.status !== 'draft') return { ok: false, error: 'NOT_DRAFT' }
  await prisma.invoice.update({ where: { id }, data: { status: 'sent' } })
  await recordEvent('invoice', id, 'marked_sent', staffActor(session), detailToken(`ch.${channel}`))
  revalidatePath('/admin/invoices')
  revalidatePath(`/admin/invoices/${id}`)
  return { ok: true }
}

/** Void → payable again, for an invoice voided by mistake. Back to Sent if
 *  it had gone out, else Draft. */
export async function restoreInvoice(id: string): Promise<InvoiceStatusResult> {
  const session = await assertAdmin()
  const invoice = await prisma.invoice.findUnique({ where: { id }, select: { status: true, quoteId: true } })
  if (!invoice) return { ok: false, error: 'NOT_FOUND' }
  if (invoice.status !== 'void') return { ok: false, error: 'NOT_VOID' }
  const wasSent = await prisma.docEvent.count({ where: { docType: 'invoice', docId: id, action: { in: ['sent', 'marked_sent'] } } })
  await prisma.invoice.update({ where: { id }, data: { status: wasSent ? 'sent' : 'draft' } })
  await recordEvent('invoice', id, 'restored', staffActor(session))
  await syncQuoteStatus(invoice.quoteId)
  revalidatePath('/admin/invoices')
  revalidatePath(`/admin/invoices/${id}`)
  return { ok: true }
}

/** Client link to the invoice PDF (for WhatsApp etc.). */
export async function invoiceLink(id: string) {
  await assertAdmin()
  const invoice = await prisma.invoice.findUnique({ where: { id }, select: { id: true, accessToken: true } })
  if (!invoice) throw new Error('Invoice not found')
  return { url: `${siteBase()}/api/invoice/${invoice.id}/pdf?token=${encodeURIComponent(invoice.accessToken)}` }
}

/** Deletes the invoice. Receipts issued against it keep their line items
 *  (copied onto the receipt), so a receipt never loses what it covers. */
export async function deleteInvoice(id: string) {
  await assertAdmin()
  const invoice = await prisma.invoice.findUnique({ where: { id }, select: { items: true, quoteId: true } })
  if (!invoice) throw new Error('Invoice not found')
  await prisma.receipt.updateMany({ where: { invoiceId: id, items: null }, data: { items: invoice.items } })
  await prisma.receipt.updateMany({ where: { invoiceId: id }, data: { invoiceId: null } })
  await prisma.invoice.delete({ where: { id } })
  await syncQuoteStatus(invoice.quoteId)
  revalidatePath('/admin/invoices')
  return { ok: true }
}

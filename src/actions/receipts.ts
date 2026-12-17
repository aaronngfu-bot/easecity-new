'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { nextDocumentNumber } from '@/lib/doc-numbers'
import { recordEvent, staffActor } from '@/lib/doc-events'
import { syncQuoteStatus } from '@/lib/quote-status-sync'
import { receiptEmailHtml } from '@/lib/commerce-emails'
import { EMAIL_RE, lineItemsTotal, parseLineItems, readLineItems, type LineItem } from '@/lib/line-items'
import type { Language } from '@/i18n/translations'
import { DOCS_EMAIL_FROM, siteUrl } from '@/lib/site-url'

/**
 * Receipt server actions (admin side). Receipts are auto-issued by the
 * Stripe webhook for online payments; these actions cover offline
 * settlement (manual issue) and re-emailing the receipt link.
 */

function formatMoney(cents: number, currency: string): string {
  return (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function siteBase(): string {
  return siteUrl()
}

async function assertAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) throw new Error('Unauthorized')
  return session
}

export type ReceiptMethod = 'bank' | 'fps' | 'alipayhk' | 'wechatpay' | 'cash' | 'cheque' | 'stripe'

/** Manually issue a receipt for an offline-settled invoice, order or quote.
 *  paymentMethod: how the money actually arrived — shown on the receipt PDF
 *  and page. Defaults to 'bank'. */
export async function issueManualReceipt(input: {
  invoiceId?: string
  orderId?: string
  quoteId?: string
  language?: Language
  paymentMethod?: ReceiptMethod
}) {
  const session = await assertAdmin()
  const actor = staffActor(session)

  let clientName = ''
  let clientEmail: string | null = null
  let amount = 0
  let currency = 'hkd'
  let quoteId = input.quoteId || null
  let orderId = input.orderId || null

  if (input.invoiceId) {
    const invoice = await prisma.invoice.findUnique({ where: { id: input.invoiceId } })
    if (!invoice) throw new Error('Invoice not found')
    if (await prisma.receipt.findFirst({ where: { invoiceId: invoice.id, status: { not: 'void' } }, select: { id: true } })) {
      throw new Error('This invoice already has a receipt')
    }
    clientName = invoice.clientName
    clientEmail = invoice.clientEmail
    amount = lineItemsTotal(readLineItems(invoice.items))
    currency = invoice.currency
    quoteId = invoice.quoteId
    // Receipt.orderId is unique: only link the order if it has no receipt yet.
    if (invoice.orderId && !(await prisma.receipt.findUnique({ where: { orderId: invoice.orderId } }))) {
      orderId = invoice.orderId
    }
  } else if (input.orderId) {
    const order = await prisma.order.findUnique({ where: { id: input.orderId }, include: { user: { select: { email: true, name: true } } } })
    if (!order) throw new Error('Order not found')
    if (await prisma.receipt.findUnique({ where: { orderId: order.id } })) throw new Error('Receipt already exists for this order')
    clientName = order.user.name || order.user.email
    clientEmail = order.user.email
    amount = order.amount
    currency = order.currency
  } else if (input.quoteId) {
    const quote = await prisma.quote.findUnique({ where: { id: input.quoteId } })
    if (!quote) throw new Error('Quote not found')
    clientName = quote.clientName
    clientEmail = quote.clientEmail
    const items = JSON.parse(quote.items) as { qty: number; unitPrice: number }[]
    amount = items.reduce((s, it) => s + it.qty * it.unitPrice, 0)
    currency = quote.currency
  } else {
    throw new Error('An order or quote reference is required')
  }

  const number = await nextDocumentNumber('REC')
  const receipt = await prisma.receipt.create({
    data: {
      number,
      invoiceId: input.invoiceId || null,
      orderId,
      quoteId,
      clientName,
      clientEmail,
      amount,
      currency,
      source: input.paymentMethod === 'stripe' ? 'stripe' : 'manual',
      accessToken: randomBytes(24).toString('base64url'),
      meta: JSON.stringify({ paymentMethod: input.paymentMethod || 'bank' }),
    },
  })

  // Settled offline: mark everything in the chain paid.
  if (input.invoiceId) {
    await prisma.invoice.update({ where: { id: input.invoiceId }, data: { status: 'paid' } }).catch(() => {})
  }
  if (quoteId) {
    // Paying an unaccepted quote accepts and settles it; an accepted one is
    // paid only once its receipts cover the total (stage-by-stage billing).
    const q = await prisma.quote.findUnique({ where: { id: quoteId }, select: { status: true } })
    if (q && ['draft', 'sent'].includes(q.status)) await prisma.quote.update({ where: { id: quoteId }, data: { status: 'paid' } }).catch(() => {})
    else await syncQuoteStatus(quoteId)
  }
  if (orderId) {
    await prisma.order.update({ where: { id: orderId }, data: { status: 'paid' } }).catch(() => {})
  }

  const paid = `Paid — receipt ${receipt.number} (${input.paymentMethod || 'bank'})`
  await recordEvent('receipt', receipt.id, 'created', actor, input.invoiceId ? 'From an invoice' : quoteId ? 'From a quotation' : 'From an order')
  if (input.invoiceId) await recordEvent('invoice', input.invoiceId, 'paid', actor, paid)
  if (quoteId) await recordEvent('quote', quoteId, 'paid', actor, paid)
  if (orderId) await recordEvent('order', orderId, 'paid', actor, paid)

  revalidatePath('/admin/receipts')
  revalidatePath('/admin/invoices')
  revalidatePath('/admin/quotes')
  return { id: receipt.id, number: receipt.number }
}

/** Standalone receipt — money received with no quote / invoice in the system. */
export async function createReceipt(input: {
  clientName: string
  clientEmail?: string
  currency?: string
  items: LineItem[]
  paymentMethod?: ReceiptMethod
  issuedAt?: string // ISO date
}) {
  const session = await assertAdmin()
  if (!input.clientName?.trim()) throw new Error('Client name required')
  const clientEmail = input.clientEmail?.trim() || null
  if (clientEmail && !EMAIL_RE.test(clientEmail)) throw new Error('Invalid client email')
  const items = parseLineItems(input.items)

  const receipt = await prisma.receipt.create({
    data: {
      number: await nextDocumentNumber('REC'),
      clientName: input.clientName.trim().slice(0, 200),
      clientEmail: clientEmail?.slice(0, 255) ?? null,
      items: JSON.stringify(items),
      amount: lineItemsTotal(items),
      currency: (input.currency || 'hkd').toLowerCase().slice(0, 8),
      source: input.paymentMethod === 'stripe' ? 'stripe' : 'manual',
      accessToken: randomBytes(24).toString('base64url'),
      meta: JSON.stringify({ paymentMethod: input.paymentMethod || 'bank' }),
      ...(input.issuedAt && { issuedAt: new Date(input.issuedAt) }),
    },
  })
  await recordEvent('receipt', receipt.id, 'created', staffActor(session), 'Standalone receipt')
  revalidatePath('/admin/receipts')
  return { id: receipt.id, number: receipt.number }
}

/** The quote a receipt settles, directly or through its invoice. */
async function receiptQuoteId(receipt: { quoteId: string | null; invoiceId: string | null }) {
  if (receipt.quoteId) return receipt.quoteId
  if (!receipt.invoiceId) return null
  return (await prisma.invoice.findUnique({ where: { id: receipt.invoiceId }, select: { quoteId: true } }))?.quoteId ?? null
}

/** Permanently deletes a receipt. The invoice it settled goes back to "sent"
 *  so it shows as unpaid again. */
export async function deleteReceipt(id: string) {
  await assertAdmin()
  const receipt = await prisma.receipt.findUnique({ where: { id } })
  if (!receipt) throw new Error('Receipt not found')
  await prisma.receipt.delete({ where: { id } })
  if (receipt.invoiceId) {
    await prisma.invoice.updateMany({ where: { id: receipt.invoiceId, status: 'paid' }, data: { status: 'sent' } })
  }
  await syncQuoteStatus(await receiptQuoteId(receipt))
  revalidatePath('/admin/receipts')
  revalidatePath('/admin/invoices')
  return { ok: true }
}

/** Re-emails the receipt link to the client. */
export async function emailReceipt(id: string) {
  const session = await assertAdmin()
  const receipt = await prisma.receipt.findUnique({ where: { id } })
  if (!receipt) throw new Error('Receipt not found')
  if (!receipt.clientEmail) throw new Error('Receipt has no client email — copy the link manually')

  const url = `${siteBase()}/receipt/${receipt.id}?token=${encodeURIComponent(receipt.accessToken)}`
  const { subject, html } = receiptEmailHtml({
    receiptUrl: url,
    language: 'en',
    number: receipt.number,
    clientName: receipt.clientName,
    total: formatMoney(receipt.amount, receipt.currency),
    currency: receipt.currency,
    issuedAt: receipt.issuedAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
  })

  if (process.env.RESEND_API_KEY) {
    const { Resend } = await import('resend')
    const resend = new Resend(process.env.RESEND_API_KEY)
    const fromEmail = DOCS_EMAIL_FROM
    const sent = await resend.emails.send({ from: fromEmail, to: [receipt.clientEmail], subject, html })
    if (sent.error) throw new Error(`Email failed: ${sent.error.message}`)
  }
  await recordEvent('receipt', id, 'emailed', staffActor(session),
    process.env.RESEND_API_KEY ? `Emailed to ${receipt.clientEmail}` : `Email not configured (${receipt.clientEmail})`)

  return { ok: true, url }
}

/** The client's receipt link (copy / open). */
export async function receiptLink(id: string) {
  await assertAdmin()
  const receipt = await prisma.receipt.findUnique({ where: { id }, select: { accessToken: true } })
  if (!receipt) throw new Error('Receipt not found')
  return { url: `${siteBase()}/receipt/${id}?token=${encodeURIComponent(receipt.accessToken)}` }
}

/** Voids a receipt — kept on record, no longer valid; the invoice it settled
 *  goes back to unpaid. Prefer this to deleting one the client has. */
export async function voidReceipt(id: string) {
  const session = await assertAdmin()
  const receipt = await prisma.receipt.findUnique({ where: { id } })
  if (!receipt) throw new Error('Receipt not found')
  if (receipt.status === 'void') return { ok: true }
  // Receipt.orderId is unique: release it so a replacement can be issued,
  // keeping the order's line items on the voided receipt.
  let items = receipt.items
  if (!items && receipt.orderId && !receipt.invoiceId && !receipt.quoteId) {
    items = (await prisma.order.findUnique({ where: { id: receipt.orderId }, select: { items: true } }))?.items ?? null
  }
  await prisma.receipt.update({ where: { id }, data: { status: 'void', orderId: null, items } })
  if (receipt.invoiceId) {
    await prisma.invoice.updateMany({ where: { id: receipt.invoiceId, status: 'paid' }, data: { status: 'sent' } })
    await recordEvent('invoice', receipt.invoiceId, 'status', staffActor(session), `Receipt ${receipt.number} voided — back to unpaid`)
  }
  await recordEvent('receipt', id, 'voided', staffActor(session), null)
  await syncQuoteStatus(await receiptQuoteId(receipt))
  revalidatePath('/admin/receipts')
  revalidatePath(`/admin/receipts/${id}`)
  revalidatePath('/admin/invoices')
  return { ok: true }
}

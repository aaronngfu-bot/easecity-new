'use server'

import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { EMAIL_RE, lineItemsTotal, parseLineItems, type LineItem } from '@/lib/line-items'
import { ORDER_STATUSES, type OrderStatus } from '@/lib/order-status'
import { recordEvent, staffActor } from '@/lib/doc-events'

/**
 * Admin order actions. Orders also arrive from Stripe checkout and from
 * confirmed quotes; these cover recording one by hand, moving its status and
 * removing it.
 */

async function assertAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) throw new Error('Unauthorized')
  return session
}

/** Manual order. Owned by the site account with the client's email when one
 *  exists, otherwise by the acting admin — the client's own name and email
 *  are kept in metadata either way. */
export async function createOrder(input: {
  clientName: string
  clientEmail?: string
  clientPhone?: string
  currency?: string
  items: LineItem[]
  status?: OrderStatus
  notes?: string
}) {
  const session = await assertAdmin()
  if (!input.clientName?.trim()) throw new Error('Client name required')
  const clientEmail = input.clientEmail?.trim() || null
  if (clientEmail && !EMAIL_RE.test(clientEmail)) throw new Error('Invalid client email')
  const items = parseLineItems(input.items)

  const user = clientEmail ? await prisma.user.findUnique({ where: { email: clientEmail }, select: { id: true } }) : null
  const order = await prisma.order.create({
    data: {
      userId: user?.id ?? session.user.id,
      status: input.status && ORDER_STATUSES.includes(input.status) ? input.status : 'created',
      amount: lineItemsTotal(items),
      currency: (input.currency || 'hkd').toLowerCase().slice(0, 8),
      items: JSON.stringify(items),
      metadata: JSON.stringify({
        source: 'manual',
        clientName: input.clientName.trim().slice(0, 200),
        clientEmail,
        clientPhone: input.clientPhone?.trim().slice(0, 40) || undefined,
        notes: input.notes?.trim().slice(0, 2000) || undefined,
      }),
    },
  })
  await recordEvent('order', order.id, 'created', staffActor(session), 'Recorded by staff')
  revalidatePath('/admin/orders')
  return { id: order.id }
}

export async function setOrderStatus(id: string, status: OrderStatus) {
  const session = await assertAdmin()
  if (!ORDER_STATUSES.includes(status)) throw new Error('Invalid status')
  const before = await prisma.order.findUnique({ where: { id }, select: { status: true } })
  await prisma.order.update({ where: { id }, data: { status } })
  if (before && before.status !== status) {
    await recordEvent('order', id, 'status', staffActor(session), `${before.status} → ${status}`)
  }
  revalidatePath('/admin/orders')
  revalidatePath(`/admin/orders/${id}`)
  return { ok: true }
}

/** Permanently deletes an order. Receipts and invoices made from it stay,
 *  keeping their own copy of the line items. */
export async function deleteOrder(id: string) {
  await assertAdmin()
  const order = await prisma.order.findUnique({ where: { id }, select: { items: true } })
  if (!order) throw new Error('Order not found')
  await prisma.receipt.updateMany({ where: { orderId: id, items: null, invoiceId: null, quoteId: null }, data: { items: order.items } })
  await prisma.receipt.updateMany({ where: { orderId: id }, data: { orderId: null } })
  await prisma.invoice.updateMany({ where: { orderId: id }, data: { orderId: null } })
  await prisma.order.delete({ where: { id } })
  revalidatePath('/admin/orders')
  return { ok: true }
}

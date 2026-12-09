export const revalidate = 0

import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { orderClient } from '@/lib/order-client'
import { formatMoney, readLineItems } from '@/lib/line-items'
import { splitDescription } from '@/lib/quote-description'
import { OrderStatusSelect } from '@/components/admin/OrderStatusSelect'
import { CreateInvoiceButton, DeleteDocButton } from '@/components/admin/DocActions'
import { IssueReceiptButton } from '@/components/admin/IssueReceiptButton'

export default async function AdminOrderDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }

  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: { user: { select: { id: true, name: true, email: true } }, quote: { select: { id: true, number: true } } },
  })
  if (!order) notFound()

  const [invoices, receipt] = await Promise.all([
    prisma.invoice.findMany({ where: { orderId: order.id }, select: { id: true, number: true, status: true } }),
    prisma.receipt.findUnique({ where: { orderId: order.id }, select: { id: true, number: true } }),
  ])
  const client = orderClient(order)
  const items = readLineItems(order.items)
  const card = 'space-y-3 rounded-lg border border-border bg-bg-surface p-6'
  const label = 'mb-1 text-xs text-text-muted'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/admin/orders" className="signal-secondary">← Orders</Link>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{client.name}</h1>
          <p className="mt-1 font-mono text-xs text-text-muted">{order.id}</p>
        </div>
        <div className="flex items-center gap-4">
          <OrderStatusSelect id={order.id} status={order.status} />
          <CreateInvoiceButton
            orderId={order.id}
            className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25 disabled:opacity-40"
          >
            Create invoice 開發票
          </CreateInvoiceButton>
          {!receipt && <IssueReceiptButton orderId={order.id} />}
          <DeleteDocButton kind="order" id={order.id} redirectTo="/admin/orders" className="text-sm text-status-danger/80 transition-colors hover:text-status-danger disabled:opacity-40" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className={card}>
          <h2 className="font-display text-sm font-semibold text-text-primary">Items</h2>
          {items.length === 0 ? (
            <p className="text-sm text-text-muted">No item data</p>
          ) : (
            <div className="divide-y divide-border/60">
              {items.map((it, i) => {
                const { title, details } = splitDescription(it.description)
                return (
                  <div key={i} className="flex justify-between gap-6 py-3 text-sm">
                    <div>
                      <p className="text-text-primary">{title}</p>
                      {details.map((d, j) => <p key={j} className="text-xs text-text-muted">{d.bullet ? '• ' : ''}{d.text}</p>)}
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-text-primary">{formatMoney(it.qty * it.unitPrice)}</p>
                      {it.qty > 1 && <p className="text-xs text-text-muted">{it.qty} × {formatMoney(it.unitPrice)}</p>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <p className="border-t border-border pt-3 text-right font-mono text-sm text-signal">
            TOTAL {formatMoney(order.amount)} {order.currency.toUpperCase()}
          </p>
        </div>

        <div className="space-y-6">
          <div className={card}>
            <h2 className="font-display text-sm font-semibold text-text-primary">Client</h2>
            <p className="text-sm text-text-primary">{client.name}</p>
            <p className="text-xs text-text-muted">{client.email || '—'}</p>
            {client.notes && <p className="whitespace-pre-wrap text-xs text-text-secondary">{client.notes}</p>}
            <Link href={`/admin/users/${order.user.id}`} className="inline-block text-xs text-signal transition-colors hover:text-signal-light">
              Site account →
            </Link>
          </div>
          <div className={card}>
            <h2 className="font-display text-sm font-semibold text-text-primary">Documents</h2>
            <div className="space-y-2 text-sm">
              <div>
                <p className={label}>Quotation</p>
                {order.quote ? <Link href={`/admin/quotes/${order.quote.id}`} className="font-mono text-xs text-signal hover:underline">{order.quote.number}</Link> : <p className="text-text-muted">—</p>}
              </div>
              <div>
                <p className={label}>Invoices</p>
                {invoices.length ? invoices.map((inv) => (
                  <Link key={inv.id} href={`/admin/invoices/${inv.id}`} className="mr-3 font-mono text-xs text-signal hover:underline">{inv.number}</Link>
                )) : <p className="text-text-muted">—</p>}
              </div>
              <div>
                <p className={label}>Receipt</p>
                {receipt ? <Link href={`/admin/receipts/${receipt.id}`} className="font-mono text-xs text-signal hover:underline">{receipt.number}</Link> : <p className="text-text-muted">—</p>}
              </div>
              {order.stripePaymentIntentId && (
                <div>
                  <p className={label}>Stripe payment</p>
                  <p className="break-all font-mono text-xs text-text-secondary">{order.stripePaymentIntentId}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

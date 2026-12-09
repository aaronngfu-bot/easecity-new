export const revalidate = 0

import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { orderClient, orderRef } from '@/lib/order-client'
import { formatMoney, readLineItems } from '@/lib/line-items'
import { splitDescription } from '@/lib/quote-description'
import { docEvents } from '@/lib/doc-events'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { OrderStatusSelect } from '@/components/admin/OrderStatusSelect'
import { OrderActions } from '@/components/admin/OrderActions'
import { StatusBadge, invoiceDisplayStatus, statusHint } from '@/components/admin/DocStatus'
import { DocTimeline, withReconstructed } from '@/components/admin/DocTimeline'
import { InfoRow, InfoSection } from '@/components/admin/InfoList'

const card = 'rounded-lg border border-border bg-bg-surface p-6'

export default async function AdminOrderDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { lang, t } = getAdminT()
  const day = (d: Date) => adminDate(d, lang)
  const to = t.order

  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      quote: { select: { id: true, number: true, clientPhone: true, status: true, validUntil: true } },
    },
  })
  if (!order) notFound()

  const [invoices, receipt, events] = await Promise.all([
    prisma.invoice.findMany({ where: { orderId: order.id }, select: { id: true, number: true, status: true, dueDate: true }, orderBy: { createdAt: 'asc' } }),
    prisma.receipt.findUnique({ where: { orderId: order.id }, select: { id: true, number: true, status: true, issuedAt: true } }),
    docEvents('order', order.id),
  ])
  const client = orderClient(order)
  const phone = client.phone ?? order.quote?.clientPhone ?? null
  const items = readLineItems(order.items)
  const ref = orderRef(order.id)
  const createdBy = events.find((e) => e.action === 'created')?.actorName
  const timeline = withReconstructed(events, [
    { action: 'created', at: order.createdAt, detail: order.quote ? `${t.receipt.quotation} ${order.quote.number}` : to.sources[client.source] ?? null },
    { action: 'paid', at: receipt?.status === 'issued' ? receipt.issuedAt : null, detail: receipt ? `${t.invoice.receipt} ${receipt.number}` : null },
  ])

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label-mono mb-2 text-signal"><Link href="/admin/orders" className="hover:underline">ADMIN.ORDERS</Link></p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-text-primary">{ref}</h1>
            <StatusBadge kind="order" status={order.status} lang={lang} size="md" />
          </div>
          <p className="mt-1 text-base text-text-primary">{client.name}</p>
          <p className="mt-0.5 text-xs text-text-muted">{statusHint('order', order.status, lang)}</p>
        </div>
        <OrderActions id={order.id} label={ref} status={order.status} hasReceipt={!!receipt && receipt.status !== 'void'} variant="bar" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="space-y-6">
          <div className={`${card} grid gap-6 sm:grid-cols-2`}>
            <InfoSection title={to.sections.client}>
              <InfoRow label={t.quote.companyName}>{client.name}</InfoRow>
              <InfoRow label={t.common.email}>
                {client.email ? <a href={`mailto:${client.email}`} className="text-signal hover:underline">{client.email}</a> : '—'}
              </InfoRow>
              <InfoRow label={t.common.phone}>
                {phone ? <a href={`tel:${phone.replace(/\s/g, '')}`} className="text-signal hover:underline">{phone}</a> : '—'}
              </InfoRow>
              <InfoRow label={to.siteAccount}>
                <Link href={`/admin/users/${order.user.id}`} className="text-signal hover:underline">{order.user.email}</Link>
              </InfoRow>
              {client.notes && <InfoRow label={to.internalNotes}><span className="whitespace-pre-wrap">{client.notes}</span></InfoRow>}
            </InfoSection>

            <InfoSection title={to.sections.order}>
              <InfoRow label={t.common.amount}>
                <span className="font-semibold">{order.currency.toUpperCase()} {formatMoney(order.amount)}</span>
                <span className="text-text-muted"> · {t.common.items(items.length)}</span>
              </InfoRow>
              <InfoRow label={to.changeStatus}><OrderStatusSelect id={order.id} status={order.status} /></InfoRow>
              <InfoRow label={t.common.source}>{to.sources[client.source] ?? client.source}</InfoRow>
              <InfoRow label={t.common.created}>
                {day(order.createdAt)}{createdBy ? <span className="text-text-muted"> · {createdBy}</span> : null}
              </InfoRow>
              {order.stripePaymentIntentId && (
                <InfoRow label={to.stripePayment}><span className="break-all font-mono text-xs">{order.stripePaymentIntentId}</span></InfoRow>
              )}
            </InfoSection>

            <InfoSection title={to.sections.documents}>
              <InfoRow label={t.receipt.quotation}>
                {order.quote ? <Link href={`/admin/quotes/${order.quote.id}`} className="font-mono text-signal hover:underline">{order.quote.number}</Link> : '—'}
              </InfoRow>
              <InfoRow label={t.quote.invoices}>
                {invoices.length ? (
                  <span className="flex flex-col gap-1">
                    {invoices.map((inv) => (
                      <span key={inv.id} className="flex items-center gap-2">
                        <Link href={`/admin/invoices/${inv.id}`} className="font-mono text-signal hover:underline">{inv.number}</Link>
                        <StatusBadge kind="invoice" status={invoiceDisplayStatus(inv.status, inv.dueDate)} lang={lang} />
                      </span>
                    ))}
                  </span>
                ) : '—'}
              </InfoRow>
              <InfoRow label={t.invoice.receipt}>
                {receipt ? (
                  <span className="flex items-center gap-2">
                    <Link href={`/admin/receipts/${receipt.id}`} className="font-mono text-signal hover:underline">{receipt.number}</Link>
                    <StatusBadge kind="receipt" status={receipt.status} lang={lang} />
                  </span>
                ) : '—'}
              </InfoRow>
            </InfoSection>
          </div>

          <div className={card}>
            <h2 className="text-sm font-medium text-text-primary">{to.itemsTitle}</h2>
            {items.length === 0 ? (
              <p className="mt-3 text-sm text-text-muted">{to.noItems}</p>
            ) : (
              <div className="mt-2 divide-y divide-border/60">
                {items.map((it, i) => {
                  const { title, details } = splitDescription(it.description)
                  return (
                    <div key={i} className="flex justify-between gap-6 py-3 text-sm">
                      <div className="min-w-0">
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
            <div className="mt-1 flex items-baseline justify-between border-t border-border pt-3 text-sm">
              <span className="font-medium text-text-primary">{t.common.total}</span>
              <span className="font-semibold tabular-nums text-text-primary">{order.currency.toUpperCase()} {formatMoney(order.amount)}</span>
            </div>
          </div>
        </div>

        <div className={`${card} self-start`}>
          <DocTimeline events={timeline} lang={lang} />
        </div>
      </div>
    </div>
  )
}

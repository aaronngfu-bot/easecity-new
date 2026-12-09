export const revalidate = 0

import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { formatMoney } from '@/lib/line-items'
import { docEvents } from '@/lib/doc-events'
import { receiptMethod } from '@/lib/receipt-meta'
import { orderRef } from '@/lib/order-client'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { ReceiptActions } from '@/components/admin/ReceiptActions'
import { StatusBadge, invoiceDisplayStatus, statusHint } from '@/components/admin/DocStatus'
import { DocTimeline, withReconstructed } from '@/components/admin/DocTimeline'
import { InfoRow, InfoSection } from '@/components/admin/InfoList'

const card = 'rounded-lg border border-border bg-bg-surface p-6'
const sectionSummary =
  'flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-text-primary [&::-webkit-details-marker]:hidden'

export default async function AdminReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { id } = await params
  const { lang, t } = getAdminT()
  const day = (d: Date) => adminDate(d, lang)
  const tr = t.receipt

  const receipt = await prisma.receipt.findUnique({ where: { id } })
  if (!receipt) notFound()

  const [invoice, quote, order, events] = await Promise.all([
    receipt.invoiceId ? prisma.invoice.findUnique({ where: { id: receipt.invoiceId }, select: { id: true, number: true, status: true, dueDate: true, poNumber: true } }) : null,
    receipt.quoteId ? prisma.quote.findUnique({ where: { id: receipt.quoteId }, select: { id: true, number: true } }) : null,
    receipt.orderId ? prisma.order.findUnique({ where: { id: receipt.orderId }, select: { id: true, status: true } }) : null,
    docEvents('receipt', receipt.id),
  ])
  const method = receiptMethod(receipt)
  const createdBy = events.find((e) => e.action === 'created')?.actorName
  const timeline = withReconstructed(events, [
    { action: 'created', at: receipt.createdAt, detail: receipt.source === 'stripe' ? tr.sourceStripe : null },
  ])

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label-mono mb-2 text-signal"><Link href="/admin/receipts" className="hover:underline">ADMIN.RECEIPTS</Link></p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-text-primary">{receipt.number}</h1>
            <StatusBadge kind="receipt" status={receipt.status} lang={lang} size="md" />
          </div>
          <p className="mt-1 text-base text-text-primary">{receipt.clientName}</p>
          <p className="mt-0.5 text-xs text-text-muted">{statusHint('receipt', receipt.status, lang)}</p>
        </div>
        <ReceiptActions id={receipt.id} number={receipt.number} status={receipt.status} clientEmail={receipt.clientEmail} variant="bar" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className={`${card} grid gap-6 sm:grid-cols-2`}>
          <InfoSection title={tr.sections.receivedFrom}>
            <InfoRow label={t.quote.companyName}>{receipt.clientName}</InfoRow>
            <InfoRow label={t.common.email}>
              {receipt.clientEmail ? <a href={`mailto:${receipt.clientEmail}`} className="text-signal hover:underline">{receipt.clientEmail}</a> : '—'}
            </InfoRow>
          </InfoSection>

          <InfoSection title={tr.sections.payment}>
            <InfoRow label={tr.amountReceived}>
              <span className="font-semibold">{receipt.currency.toUpperCase()} {formatMoney(receipt.amount)}</span>
            </InfoRow>
            <InfoRow label={t.common.paymentMethod}>{t.methods[method] ?? method}</InfoRow>
            <InfoRow label={tr.dateReceived}>{day(receipt.issuedAt)}</InfoRow>
            <InfoRow label={t.common.source}>{receipt.source === 'stripe' ? tr.sourceStripe : tr.sourceManual}</InfoRow>
          </InfoSection>

          <InfoSection title={tr.sections.references}>
            <InfoRow label={tr.invoice}>
              {invoice ? (
                <span className="flex items-center gap-2">
                  <Link href={`/admin/invoices/${invoice.id}`} className="font-mono text-signal hover:underline">{invoice.number}</Link>
                  <StatusBadge kind="invoice" status={invoiceDisplayStatus(invoice.status, invoice.dueDate)} lang={lang} />
                </span>
              ) : '—'}
            </InfoRow>
            {invoice?.poNumber && <InfoRow label={t.invoice.poNumber}><span className="font-mono">{invoice.poNumber}</span></InfoRow>}
            <InfoRow label={tr.quotation}>
              {quote ? <Link href={`/admin/quotes/${quote.id}`} className="font-mono text-signal hover:underline">{quote.number}</Link> : '—'}
            </InfoRow>
            <InfoRow label={tr.order}>
              {order ? (
                <span className="flex items-center gap-2">
                  <Link href={`/admin/orders/${order.id}`} className="font-mono text-signal hover:underline">{orderRef(order.id)}</Link>
                  <StatusBadge kind="order" status={order.status} lang={lang} />
                </span>
              ) : '—'}
            </InfoRow>
          </InfoSection>

          <InfoSection title={t.invoice.sections.history}>
            <InfoRow label={t.common.created}>
              {day(receipt.createdAt)}{createdBy ? <span className="text-text-muted"> · {createdBy}</span> : null}
            </InfoRow>
          </InfoSection>
        </div>

        <div className={`${card} self-start`}>
          <DocTimeline events={timeline} lang={lang} />
        </div>
      </div>

      <details className={card} open>
        <summary className={sectionSummary}>
          <span>{t.issuer.previewTitle}</span>
          <a href={`/api/receipt/${receipt.id}/pdf?lang=${lang}`} target="_blank" rel="noopener noreferrer" className="text-xs text-signal hover:underline">
            {t.common.open}
          </a>
        </summary>
        <iframe
          src={`/api/receipt/${receipt.id}/pdf?lang=${lang}`}
          title={`${receipt.number} PDF`}
          className="mt-5 h-[780px] w-full rounded-md border border-border bg-white"
        />
      </details>
    </div>
  )
}

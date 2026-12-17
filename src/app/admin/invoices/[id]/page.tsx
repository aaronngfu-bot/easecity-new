export const revalidate = 0

import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { getCompanyPayDetails } from '@/lib/company-details'
import { formatMoney, lineItemsTotal, readLineItems } from '@/lib/line-items'
import { docEvents } from '@/lib/doc-events'
import { InvoiceForm } from '@/components/admin/InvoiceForm'
import { DocIssuerPanel } from '@/components/admin/DocIssuerPanel'
import { InvoiceActions } from '@/components/admin/InvoiceActions'
import { StatusBadge, invoiceDisplayStatus, statusHint } from '@/components/admin/DocStatus'
import { DocTimeline, withReconstructed } from '@/components/admin/DocTimeline'
import { InfoRow, InfoSection } from '@/components/admin/InfoList'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'

const card = 'rounded-lg border border-border bg-bg-surface p-6'
const sectionSummary =
  'flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-text-primary [&::-webkit-details-marker]:hidden'

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { id } = await params
  const { lang, t } = getAdminT()
  const day = (d: Date) => adminDate(d, lang)
  const ti = t.invoice

  const invoice = await prisma.invoice.findUnique({ where: { id } })
  if (!invoice) notFound()
  const [company, quote, receipt, events, po] = await Promise.all([
    getCompanyPayDetails(),
    invoice.quoteId ? prisma.quote.findUnique({ where: { id: invoice.quoteId }, select: { id: true, number: true, paymentTermsKind: true } }) : null,
    prisma.receipt.findFirst({ where: { invoiceId: invoice.id, status: { not: 'void' } }, select: { id: true, number: true, issuedAt: true } }),
    docEvents('invoice', invoice.id),
    invoice.quoteId && invoice.poNumber
      ? prisma.purchaseOrder.findUnique({ where: { quoteId_number: { quoteId: invoice.quoteId, number: invoice.poNumber } }, select: { id: true } })
      : null,
  ])

  const items = readLineItems(invoice.items)
  const shown = invoiceDisplayStatus(invoice.status, invoice.dueDate)
  const createdBy = events.find((e) => e.action === 'created')?.actorName
  const lastSent = events.find((e) => e.action === 'sent')
  const daysToDue = invoice.dueDate ? Math.ceil((invoice.dueDate.getTime() - Date.now()) / 864e5) : null
  const timeline = withReconstructed(events, [
    { action: 'created', at: invoice.createdAt, detail: quote ? `${ti.quotation} ${quote.number}` : null },
    { action: 'paid', at: receipt?.issuedAt ?? null, detail: receipt ? `${ti.receipt} ${receipt.number}` : null },
  ])

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label-mono mb-2 text-signal"><Link href="/admin/invoices" className="hover:underline">ADMIN.INVOICES</Link></p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-text-primary">{invoice.number}</h1>
            <StatusBadge kind="invoice" status={shown} lang={lang} size="md" />
          </div>
          <p className="mt-1 text-base text-text-primary">{invoice.clientName}</p>
          <p className="mt-0.5 text-xs text-text-muted">{statusHint('invoice', shown, lang)}</p>
        </div>
        <InvoiceActions id={invoice.id} number={invoice.number} status={invoice.status} clientEmail={invoice.clientEmail} hasReceipt={!!receipt} variant="bar" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className={`${card} grid gap-6 sm:grid-cols-2`}>
          <InfoSection title={ti.sections.billTo}>
            <InfoRow label={t.quote.companyName}>{invoice.clientName}</InfoRow>
            <InfoRow label={t.common.email}>
              {invoice.clientEmail ? <a href={`mailto:${invoice.clientEmail}`} className="text-signal hover:underline">{invoice.clientEmail}</a> : '—'}
            </InfoRow>
            <InfoRow label={ti.billingAddress}>{invoice.clientAddress ? <span className="whitespace-pre-line">{invoice.clientAddress}</span> : '—'}</InfoRow>
            <InfoRow label={t.common.languageDoc}>{invoice.language === 'en' ? t.common.english : t.common.chinese}</InfoRow>
          </InfoSection>

          <InfoSection title={ti.sections.amount}>
            <InfoRow label={ti.amountDue}>
              <span className="font-semibold">{invoice.currency.toUpperCase()} {formatMoney(lineItemsTotal(items))}</span>
              <span className="text-text-muted"> · {t.common.items(items.length)}</span>
            </InfoRow>
            <InfoRow label={ti.issued}>{day(invoice.issuedAt)}</InfoRow>
            <InfoRow label={ti.due}>
              {invoice.dueDate ? (
                <>
                  {day(invoice.dueDate)}
                  {daysToDue !== null && invoice.status === 'sent' && (
                    <span className={daysToDue < 0 ? 'text-status-danger' : daysToDue <= 7 ? 'text-status-warning' : 'text-text-muted'}>
                      {' · '}{daysToDue < 0 ? ti.overdueBy(t.common.days(-daysToDue)) : ti.dueIn(t.common.days(daysToDue))}
                    </span>
                  )}
                </>
              ) : '—'}
            </InfoRow>
            <InfoRow label={t.common.paymentMethod}>{invoice.paymentMode === 'stripe' ? t.common.online : t.common.offline}</InfoRow>
          </InfoSection>

          <InfoSection title={ti.sections.references}>
            <InfoRow label={ti.poNumber}>
              {!invoice.poNumber ? '—'
                : po ? <Link href={`/admin/purchase-orders/${po.id}`} className="font-mono text-signal hover:underline">{invoice.poNumber}</Link>
                  : <span className="font-mono">{invoice.poNumber}</span>}
            </InfoRow>
            <InfoRow label={ti.quotation}>
              {quote ? <Link href={`/admin/quotes/${quote.id}`} className="font-mono text-signal hover:underline">{quote.number}</Link> : '—'}
            </InfoRow>
            <InfoRow label={ti.receipt}>
              {receipt ? <Link href={`/admin/receipts/${receipt.id}`} className="font-mono text-signal hover:underline">{receipt.number}</Link> : '—'}
            </InfoRow>
          </InfoSection>

          <InfoSection title={ti.sections.history}>
            <InfoRow label={t.common.created}>
              {day(invoice.createdAt)}{createdBy ? <span className="text-text-muted"> · {createdBy}</span> : null}
            </InfoRow>
            <InfoRow label={t.common.lastSent}>
              {lastSent ? <>{day(lastSent.createdAt)} <span className="text-text-muted">· {lastSent.actorName}</span></> : '—'}
            </InfoRow>
            <InfoRow label={ti.signatory}>{invoice.issuerName || company.contactName || '—'}</InfoRow>
          </InfoSection>
        </div>

        <div className={card}>
          <DocTimeline events={timeline} lang={lang} />
        </div>
      </div>

      <details className={card} open={invoice.status === 'draft'}>
        <summary className={sectionSummary}>
          <span>{ti.detailsSection} <span className="text-xs font-normal text-text-muted">· {invoice.status === 'paid' ? ti.detailsHintLocked : ti.detailsHintEdit}</span></span>
          <span className="text-xs text-signal">{invoice.status === 'paid' ? t.common.view : t.common.edit}</span>
        </summary>
        <div className="mt-5">
          <InvoiceForm
            invoice={{
              id: invoice.id,
              clientName: invoice.clientName,
              clientEmail: invoice.clientEmail,
              clientAddress: invoice.clientAddress,
              language: invoice.language,
              currency: invoice.currency,
              items,
              notes: invoice.notes,
              issuedAt: invoice.issuedAt.toISOString(),
              dueDate: invoice.dueDate ? invoice.dueDate.toISOString() : null,
              poNumber: invoice.poNumber,
              paymentMode: invoice.paymentMode,
              status: invoice.status,
            }}
          />
        </div>
      </details>

      <details className={card}>
        <summary className={sectionSummary}>
          <span>{t.quote.issuerSection} {invoice.issuerName && <span className="text-xs font-normal text-text-muted">· {invoice.issuerName}{invoice.issuerChop ? ` · ${t.quote.chop}` : ''}</span>}</span>
          <span className="text-xs text-signal">{t.common.open}</span>
        </summary>
        <div className="mt-5">
          <DocIssuerPanel
            kind="invoice"
            docId={invoice.id}
            initial={{
              name: invoice.issuerName,
              email: invoice.issuerEmail,
              title: invoice.issuerTitle,
              signatureUrl: invoice.issuerSignatureUrl,
              chop: invoice.issuerChop,
            }}
            defaults={{ name: company.contactName, email: company.contactEmail, title: company.contactTitle }}
            chopUrl={company.companyChopUrl}
            defaultLang={invoice.language === 'en' ? 'en' : 'zh'}
          />
        </div>
      </details>
    </div>
  )
}

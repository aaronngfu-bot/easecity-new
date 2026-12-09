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

const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Hong_Kong' })
const card = 'rounded-lg border border-border bg-bg-surface p-6'
const sectionSummary =
  'flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-text-primary [&::-webkit-details-marker]:hidden'

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { id } = await params

  const invoice = await prisma.invoice.findUnique({ where: { id } })
  if (!invoice) notFound()
  const [company, quote, receipt, events] = await Promise.all([
    getCompanyPayDetails(),
    invoice.quoteId ? prisma.quote.findUnique({ where: { id: invoice.quoteId }, select: { id: true, number: true, paymentTermsKind: true } }) : null,
    prisma.receipt.findFirst({ where: { invoiceId: invoice.id }, select: { id: true, number: true, issuedAt: true } }),
    docEvents('invoice', invoice.id),
  ])

  const items = readLineItems(invoice.items)
  const shown = invoiceDisplayStatus(invoice.status, invoice.dueDate)
  const createdBy = events.find((e) => e.action === 'created')?.actorName
  const lastSent = events.find((e) => e.action === 'sent')
  const daysToDue = invoice.dueDate ? Math.ceil((invoice.dueDate.getTime() - Date.now()) / 864e5) : null
  const timeline = withReconstructed(events, [
    { action: 'created', at: invoice.createdAt, detail: quote ? `From quotation ${quote.number}` : null },
    { action: 'paid', at: receipt?.issuedAt ?? null, detail: receipt ? `Receipt ${receipt.number}` : null },
  ])

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label-mono mb-2 text-signal"><Link href="/admin/invoices" className="hover:underline">ADMIN.INVOICES</Link></p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-text-primary">{invoice.number}</h1>
            <StatusBadge kind="invoice" status={shown} size="md" />
          </div>
          <p className="mt-1 text-base text-text-primary">{invoice.clientName}</p>
          <p className="mt-0.5 text-xs text-text-muted">{statusHint('invoice', shown)}</p>
        </div>
        <InvoiceActions id={invoice.id} number={invoice.number} status={invoice.status} clientEmail={invoice.clientEmail} hasReceipt={!!receipt} variant="bar" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className={`${card} grid gap-6 sm:grid-cols-2`}>
          <InfoSection title="Bill to 客戶">
            <InfoRow label="Company / name">{invoice.clientName}</InfoRow>
            <InfoRow label="Email">
              {invoice.clientEmail ? <a href={`mailto:${invoice.clientEmail}`} className="text-signal hover:underline">{invoice.clientEmail}</a> : '—'}
            </InfoRow>
            <InfoRow label="Billing address">{invoice.clientAddress ? <span className="whitespace-pre-line">{invoice.clientAddress}</span> : '—'}</InfoRow>
            <InfoRow label="Document language">{invoice.language === 'en' ? 'English' : '繁中'}</InfoRow>
          </InfoSection>

          <InfoSection title="Amount 金額">
            <InfoRow label="Amount due">
              <span className="font-semibold">{invoice.currency.toUpperCase()} {formatMoney(lineItemsTotal(items))}</span>
              <span className="text-text-muted"> · {items.length} item{items.length === 1 ? '' : 's'}</span>
            </InfoRow>
            <InfoRow label="Issued">{day(invoice.issuedAt)}</InfoRow>
            <InfoRow label="Due">
              {invoice.dueDate ? (
                <>
                  {day(invoice.dueDate)}
                  {daysToDue !== null && invoice.status === 'sent' && (
                    <span className={daysToDue < 0 ? 'text-status-danger' : daysToDue <= 7 ? 'text-status-warning' : 'text-text-muted'}>
                      {' · '}{daysToDue < 0 ? `${-daysToDue} day${daysToDue === -1 ? '' : 's'} overdue` : `due in ${daysToDue} day${daysToDue === 1 ? '' : 's'}`}
                    </span>
                  )}
                </>
              ) : '—'}
            </InfoRow>
            <InfoRow label="Payment method">{invoice.paymentMode === 'stripe' ? 'Online (Stripe)' : 'Offline / bank transfer'}</InfoRow>
          </InfoSection>

          <InfoSection title="References 參考">
            <InfoRow label="Client PO No.">{invoice.poNumber ? <span className="font-mono">{invoice.poNumber}</span> : '—'}</InfoRow>
            <InfoRow label="Quotation">
              {quote ? <Link href={`/admin/quotes/${quote.id}`} className="font-mono text-signal hover:underline">{quote.number}</Link> : '—'}
            </InfoRow>
            <InfoRow label="Receipt">
              {receipt ? <Link href={`/admin/receipts/${receipt.id}`} className="font-mono text-signal hover:underline">{receipt.number}</Link> : '—'}
            </InfoRow>
          </InfoSection>

          <InfoSection title="History 紀錄">
            <InfoRow label="Created">
              {day(invoice.createdAt)}{createdBy ? <span className="text-text-muted"> · {createdBy}</span> : null}
            </InfoRow>
            <InfoRow label="Last sent">
              {lastSent ? <>{day(lastSent.createdAt)} <span className="text-text-muted">· {lastSent.actorName}</span></> : '—'}
            </InfoRow>
            <InfoRow label="Signatory">{invoice.issuerName || company.contactName || '—'}</InfoRow>
          </InfoSection>
        </div>

        <div className={card}>
          <DocTimeline events={timeline} />
        </div>
      </div>

      <details className={card} open={invoice.status === 'draft'}>
        <summary className={sectionSummary}>
          <span>Invoice details 發票內容 <span className="text-xs font-normal text-text-muted">· {invoice.status === 'paid' ? 'locked once paid' : 'client, items, dates, PO number'}</span></span>
          <span className="text-xs text-signal">{invoice.status === 'paid' ? 'View' : 'Edit'}</span>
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
          <span>Signatory, chop &amp; PDF preview 簽發人、印章及預覽 {invoice.issuerName && <span className="text-xs font-normal text-text-muted">· {invoice.issuerName}{invoice.issuerChop ? ' · chop' : ''}</span>}</span>
          <span className="text-xs text-signal">Open</span>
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

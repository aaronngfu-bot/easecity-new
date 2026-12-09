export const revalidate = 0

import Link from 'next/link'
import { redirect, notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { QuoteForm } from '@/components/admin/QuoteForm'
import { DocIssuerPanel } from '@/components/admin/DocIssuerPanel'
import { QuotePoPanel } from '@/components/admin/QuotePoPanel'
import { QuoteActions } from '@/components/admin/QuoteActions'
import { StatusBadge, invoiceDisplayStatus, quoteDisplayStatus, statusHint } from '@/components/admin/DocStatus'
import { DocTimeline, withReconstructed } from '@/components/admin/DocTimeline'
import { InfoRow, InfoSection } from '@/components/admin/InfoList'
import { getCompanyPayDetails } from '@/lib/company-details'
import { docEvents } from '@/lib/doc-events'
import { PAYMENT_TERMS_PRESETS, paymentTermsText } from '@/lib/payment-terms'
import { formatMoney, lineItemsTotal, readLineItems } from '@/lib/line-items'

const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Hong_Kong' })
const card = 'rounded-lg border border-border bg-bg-surface p-6'
const sectionSummary =
  'flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-text-primary [&::-webkit-details-marker]:hidden'

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { id } = await params

  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote) notFound()

  const [company, events, invoices, orders] = await Promise.all([
    getCompanyPayDetails(),
    docEvents('quote', quote.id),
    prisma.invoice.findMany({ where: { quoteId: quote.id }, select: { id: true, number: true, status: true, dueDate: true }, orderBy: { createdAt: 'asc' } }),
    prisma.order.findMany({ where: { quoteId: quote.id }, select: { id: true, status: true, createdAt: true } }),
  ])
  const receipts = await prisma.receipt.findMany({
    where: { OR: [{ quoteId: quote.id }, { invoiceId: { in: invoices.map((i) => i.id) } }] },
    select: { id: true, number: true, issuedAt: true },
  })

  const items = readLineItems(quote.items)
  const total = lineItemsTotal(items)
  const displayStatus = quoteDisplayStatus(quote.status, quote.validUntil)
  const createdBy = events.find((e) => e.action === 'created')?.actorName
  const lastSent = events.find((e) => e.action === 'sent')
  const daysLeft = quote.validUntil ? Math.ceil((quote.validUntil.getTime() - Date.now()) / 864e5) : null
  const termsLabel =
    quote.paymentTermsKind === 'custom' ? 'Custom 自訂' : PAYMENT_TERMS_PRESETS[quote.paymentTermsKind === 'po' ? 'po' : 'standard'].label
  const timeline = withReconstructed(events, [
    { action: 'created', at: quote.createdAt },
    { action: 'confirmed', at: quote.poNumber ? null : quote.confirmedAt, detail: quote.signerName ? `Signed by ${quote.signerName}` : null },
    { action: 'po_recorded', at: quote.poNumber ? quote.confirmedAt : null, detail: quote.poNumber ? `PO ${quote.poNumber}` : null },
  ])
  const editable = ['draft', 'sent'].includes(quote.status)

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label-mono mb-2 text-signal">
            <Link href="/admin/quotes" className="hover:underline">ADMIN.QUOTES</Link>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-text-primary">{quote.number}</h1>
            <StatusBadge kind="quote" status={displayStatus} size="md" />
          </div>
          <p className="mt-1 text-base text-text-primary">{quote.clientName}</p>
          <p className="mt-0.5 text-xs text-text-muted">{statusHint('quote', displayStatus)}</p>
        </div>
        <QuoteActions id={quote.id} number={quote.number} status={quote.status} clientEmail={quote.clientEmail} variant="bar" />
      </div>

      {/* Overview + activity */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className={`${card} grid gap-6 sm:grid-cols-2`}>
          <InfoSection title="Client 客戶">
            <InfoRow label="Company / name">{quote.clientName}</InfoRow>
            <InfoRow label="Email">
              {quote.clientEmail ? <a href={`mailto:${quote.clientEmail}`} className="text-signal hover:underline">{quote.clientEmail}</a> : '—'}
            </InfoRow>
            <InfoRow label="Phone">
              {quote.clientPhone ? <a href={`tel:${quote.clientPhone.replace(/\s/g, '')}`} className="text-signal hover:underline">{quote.clientPhone}</a> : '—'}
            </InfoRow>
            <InfoRow label="Document language">{quote.language === 'en' ? 'English' : quote.language === 'zh-CN' ? '简体' : '繁中'}</InfoRow>
            {quote.sessionId && (
              <InfoRow label="Source">
                <Link href={`/admin/support/${quote.sessionId}`} className="text-signal hover:underline">Support chat</Link>
              </InfoRow>
            )}
          </InfoSection>

          <InfoSection title="Commercial 商業條款">
            <InfoRow label="Total">
              <span className="font-semibold">{quote.currency.toUpperCase()} {formatMoney(total)}</span>
              <span className="text-text-muted"> · {items.length} item{items.length === 1 ? '' : 's'}</span>
            </InfoRow>
            <InfoRow label="Payment terms">
              <span className="block">{termsLabel}</span>
              <span className="block text-xs text-text-muted">{paymentTermsText(quote.paymentTermsKind, quote.paymentTermsCustom, 'en')}</span>
            </InfoRow>
            <InfoRow label="Payment method">{quote.paymentMode === 'stripe' ? 'Online (Stripe)' : 'Offline / bank transfer'}</InfoRow>
            <InfoRow label="Valid until">
              {quote.validUntil ? (
                <>
                  {day(quote.validUntil)}
                  {daysLeft !== null && ['draft', 'sent'].includes(quote.status) && (
                    <span className={daysLeft < 0 ? 'text-status-danger' : daysLeft <= 7 ? 'text-status-warning' : 'text-text-muted'}>
                      {' · '}{daysLeft < 0 ? `expired ${-daysLeft} day${daysLeft === -1 ? '' : 's'} ago` : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
                    </span>
                  )}
                </>
              ) : '—'}
            </InfoRow>
            <InfoRow label="T&C version">{quote.termsSnapshot ? 'Frozen at send / acceptance' : 'Current terms (freezes when sent)'}</InfoRow>
          </InfoSection>

          <InfoSection title="Acceptance 接納">
            <InfoRow label="Created">
              {day(quote.createdAt)}{createdBy ? <span className="text-text-muted"> · {createdBy}</span> : null}
            </InfoRow>
            <InfoRow label="Last sent">
              {lastSent ? <>{day(lastSent.createdAt)} <span className="text-text-muted">· {lastSent.actorName}</span></> : '—'}
            </InfoRow>
            <InfoRow label="Accepted">{quote.confirmedAt ? day(quote.confirmedAt) : '—'}</InfoRow>
            <InfoRow label="How">
              {quote.poNumber ? <>Purchase order <span className="font-mono">{quote.poNumber}</span></>
                : quote.signerName ? <>Signed online by {quote.signerName}</>
                  : quote.confirmedAt ? 'Confirmed online' : '—'}
            </InfoRow>
            <InfoRow label="Signed PDF">
              {quote.signedPdfUrl ? (
                <a href={quote.signedPdfUrl} target="_blank" rel="noopener noreferrer" className="text-signal hover:underline">{quote.signedPdfName || 'Download'}</a>
              ) : '—'}
            </InfoRow>
          </InfoSection>

          <InfoSection title="Linked documents 相關單據">
            <InfoRow label="Invoices">
              {invoices.length ? (
                <span className="flex flex-col gap-1">
                  {invoices.map((inv) => (
                    <span key={inv.id} className="flex items-center gap-2">
                      <Link href={`/admin/invoices/${inv.id}`} className="font-mono text-signal hover:underline">{inv.number}</Link>
                      <StatusBadge kind="invoice" status={invoiceDisplayStatus(inv.status, inv.dueDate)} />
                    </span>
                  ))}
                </span>
              ) : '—'}
            </InfoRow>
            <InfoRow label="Receipts">
              {receipts.length ? (
                <span className="flex flex-col gap-1">
                  {receipts.map((r) => (
                    <Link key={r.id} href={`/admin/receipts/${r.id}`} className="font-mono text-signal hover:underline">{r.number}</Link>
                  ))}
                </span>
              ) : '—'}
            </InfoRow>
            <InfoRow label="Orders">
              {orders.length ? (
                <span className="flex flex-col gap-1">
                  {orders.map((o) => (
                    <Link key={o.id} href={`/admin/orders/${o.id}`} className="text-signal hover:underline">{o.status} · {day(o.createdAt)}</Link>
                  ))}
                </span>
              ) : '—'}
            </InfoRow>
          </InfoSection>
        </div>

        <div className={card}>
          <DocTimeline events={timeline} />
        </div>
      </div>

      {/* Working sections */}
      <details className={card} open={quote.status === 'draft'}>
        <summary className={sectionSummary}>
          <span>Quote details 報價內容 {editable ? <span className="text-xs font-normal text-text-muted">· client, items, payment terms</span> : <span className="text-xs font-normal text-text-muted">· locked after acceptance</span>}</span>
          <span className="text-xs text-signal">{editable ? 'Edit' : 'View'}</span>
        </summary>
        <div className="mt-5">
          <QuoteForm
            quote={{
              id: quote.id,
              clientName: quote.clientName,
              clientEmail: quote.clientEmail,
              clientPhone: quote.clientPhone,
              language: quote.language,
              currency: quote.currency,
              items: JSON.parse(quote.items),
              notes: quote.notes,
              validUntil: quote.validUntil ? quote.validUntil.toISOString() : null,
              paymentMode: quote.paymentMode,
              paymentTermsKind: quote.paymentTermsKind,
              paymentTermsCustom: quote.paymentTermsCustom,
              status: quote.status,
            }}
          />
        </div>
      </details>

      <details className={card} open={quote.paymentTermsKind === 'po' && !quote.poNumber && quote.status !== 'cancelled'}>
        <summary className={sectionSummary}>
          <span>Purchase order 採購單 {quote.poNumber && <span className="font-mono text-xs font-normal text-text-muted">· {quote.poNumber}</span>}</span>
          <span className="text-xs text-signal">{quote.poNumber ? 'View' : 'Record'}</span>
        </summary>
        <div className="mt-5">
          <QuotePoPanel quoteId={quote.id} quoteNumber={quote.number} poNumber={quote.poNumber} status={quote.status} />
        </div>
      </details>

      <details className={card}>
        <summary className={sectionSummary}>
          <span>Signatory, chop &amp; PDF preview 簽發人、印章及預覽 {quote.issuerName && <span className="text-xs font-normal text-text-muted">· {quote.issuerName}{quote.issuerChop ? ' · chop' : ''}</span>}</span>
          <span className="text-xs text-signal">Open</span>
        </summary>
        <div className="mt-5">
          <DocIssuerPanel
            kind="quote"
            docId={quote.id}
            initial={{
              name: quote.issuerName,
              email: quote.issuerEmail,
              title: quote.issuerTitle,
              signatureUrl: quote.issuerSignatureUrl,
              chop: quote.issuerChop,
            }}
            defaults={{ name: company.contactName, email: company.contactEmail, title: company.contactTitle }}
            chopUrl={company.companyChopUrl}
            defaultLang={quote.language === 'en' ? 'en' : 'zh'}
          />
        </div>
      </details>
    </div>
  )
}

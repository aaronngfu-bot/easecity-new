export const revalidate = 0

import Link from 'next/link'
import { redirect, notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { QuoteForm } from '@/components/admin/QuoteForm'
import { DocIssuerPanel } from '@/components/admin/DocIssuerPanel'
import { QuotePoSection } from '@/components/admin/po/QuotePoSection'
import { QuoteActions } from '@/components/admin/QuoteActions'
import { QuoteStatusPanel } from '@/components/admin/QuoteStatusPanel'
import { StatusBadge, invoiceDisplayStatus, quoteDisplayStatus, statusHint } from '@/components/admin/DocStatus'
import { DocTimeline, withReconstructed } from '@/components/admin/DocTimeline'
import { InfoRow, InfoSection } from '@/components/admin/InfoList'
import { getCompanyPayDetails } from '@/lib/company-details'
import { docEvents } from '@/lib/doc-events'
import { paymentTermsText } from '@/lib/payment-terms'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { formatMoney, lineItemsTotal, readLineItems } from '@/lib/line-items'
import { orderRef } from '@/lib/order-client'

const card = 'rounded-lg border border-border bg-bg-surface p-6'
const sectionSummary =
  'flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-text-primary [&::-webkit-details-marker]:hidden'

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { id } = await params
  const { lang, t } = getAdminT()
  const day = (d: Date) => adminDate(d, lang)
  const tq = t.quote

  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote) notFound()

  const [company, events, invoices, orders, purchaseOrders] = await Promise.all([
    getCompanyPayDetails(),
    docEvents('quote', quote.id),
    prisma.invoice.findMany({ where: { quoteId: quote.id }, select: { id: true, number: true, status: true, dueDate: true }, orderBy: { createdAt: 'asc' } }),
    prisma.order.findMany({ where: { quoteId: quote.id }, select: { id: true, status: true, createdAt: true } }),
    prisma.purchaseOrder.findMany({
      where: { quoteId: quote.id },
      orderBy: { createdAt: 'asc' },
      include: { stages: { select: { status: true } }, _count: { select: { attachments: true } } },
    }),
  ])
  const receipts = await prisma.receipt.findMany({
    where: { OR: [{ quoteId: quote.id }, { invoiceId: { in: invoices.map((i) => i.id) } }] },
    select: { id: true, number: true, issuedAt: true },
  })

  const items = readLineItems(quote.items)
  const total = lineItemsTotal(items)
  const displayStatus = quoteDisplayStatus(quote.status, quote.validUntil)
  const createdBy = events.find((e) => e.action === 'created')?.actorName
  const lastSent = events.find((e) => e.action === 'sent' || e.action === 'marked_sent')
  const acceptedByStaff = events.find((e) => e.action === 'accepted')?.actorName
  const daysLeft = quote.validUntil ? Math.ceil((quote.validUntil.getTime() - Date.now()) / 864e5) : null
  const termsLabel =
    quote.paymentTermsKind === 'custom' ? t.quoteForm.custom : quote.paymentTermsKind === 'po' ? t.quoteForm.presetPo : t.quoteForm.presetStandard
  const timeline = withReconstructed(events, [
    { action: 'created', at: quote.createdAt },
    { action: 'confirmed', at: quote.poNumber || (quote.acceptedVia && quote.acceptedVia !== 'online') ? null : quote.confirmedAt, detail: quote.signerName ? tq.signedOnlineBy(quote.signerName) : null },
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
            <StatusBadge kind="quote" status={displayStatus} lang={lang} size="md" />
          </div>
          <p className="mt-1 text-base text-text-primary">{quote.clientName}</p>
          <p className="mt-0.5 text-xs text-text-muted">{statusHint('quote', displayStatus, lang)}</p>
        </div>
        <QuoteActions id={quote.id} number={quote.number} status={quote.status} clientEmail={quote.clientEmail} variant="bar" />
      </div>

      <QuoteStatusPanel
        id={quote.id}
        status={quote.status}
        displayStatus={displayStatus}
        clientUploadedSignedCopy={!!quote.signedPdfUrl}
      />

      {/* Overview + activity */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className={`${card} grid gap-6 sm:grid-cols-2`}>
          <InfoSection title={tq.sections.client}>
            <InfoRow label={tq.companyName}>{quote.clientName}</InfoRow>
            <InfoRow label={t.common.email}>
              {quote.clientEmail ? <a href={`mailto:${quote.clientEmail}`} className="text-signal hover:underline">{quote.clientEmail}</a> : '—'}
            </InfoRow>
            <InfoRow label={t.common.phone}>
              {quote.clientPhone ? <a href={`tel:${quote.clientPhone.replace(/\s/g, '')}`} className="text-signal hover:underline">{quote.clientPhone}</a> : '—'}
            </InfoRow>
            <InfoRow label={t.common.languageDoc}>{quote.language === 'en' ? t.common.english : quote.language === 'zh-CN' ? t.common.simplified : t.common.chinese}</InfoRow>
            {quote.sessionId && (
              <InfoRow label={t.common.source}>
                <Link href={`/admin/support/${quote.sessionId}`} className="text-signal hover:underline">{tq.supportChat}</Link>
              </InfoRow>
            )}
          </InfoSection>

          <InfoSection title={tq.sections.commercial}>
            <InfoRow label={t.common.total}>
              <span className="font-semibold">{quote.currency.toUpperCase()} {formatMoney(total)}</span>
              <span className="text-text-muted"> · {t.common.items(items.length)}</span>
            </InfoRow>
            <InfoRow label={tq.paymentTerms}>
              <span className="block">{termsLabel}</span>
              <span className="block text-xs text-text-muted">{paymentTermsText(quote.paymentTermsKind, quote.paymentTermsCustom, lang)}</span>
            </InfoRow>
            <InfoRow label={t.common.paymentMethod}>{quote.paymentMode === 'stripe' ? t.common.online : t.common.offline}</InfoRow>
            <InfoRow label={tq.validUntil}>
              {quote.validUntil ? (
                <>
                  {day(quote.validUntil)}
                  {daysLeft !== null && ['draft', 'sent'].includes(quote.status) && (
                    <span className={daysLeft < 0 ? 'text-status-danger' : daysLeft <= 7 ? 'text-status-warning' : 'text-text-muted'}>
                      {' · '}{daysLeft < 0 ? tq.expiredAgo(t.common.days(-daysLeft)) : tq.left(t.common.days(daysLeft))}
                    </span>
                  )}
                </>
              ) : '—'}
            </InfoRow>
            <InfoRow label={tq.termsVersion}>{quote.termsSnapshot ? tq.termsFrozen : tq.termsCurrent}</InfoRow>
          </InfoSection>

          <InfoSection title={tq.sections.acceptance}>
            <InfoRow label={t.common.created}>
              {day(quote.createdAt)}{createdBy ? <span className="text-text-muted"> · {createdBy}</span> : null}
            </InfoRow>
            <InfoRow label={t.common.lastSent}>
              {lastSent ? <>{day(lastSent.createdAt)} <span className="text-text-muted">· {lastSent.actorName}</span></> : '—'}
            </InfoRow>
            <InfoRow label={tq.accepted}>{quote.confirmedAt ? day(quote.confirmedAt) : '—'}</InfoRow>
            <InfoRow label={tq.how}>
              {!quote.confirmedAt ? '—'
                : quote.acceptedVia === 'po' || (!quote.acceptedVia && quote.poNumber) ? <>{tq.byPo} <span className="font-mono">{quote.poNumber}</span></>
                  : quote.acceptedVia && quote.acceptedVia !== 'online' ? (
                    <>
                      {t.quoteStatus.methods[quote.acceptedVia] ?? quote.acceptedVia}
                      {acceptedByStaff && <span className="text-text-muted"> · {t.quoteStatus.recordedBy(acceptedByStaff)}</span>}
                    </>
                  )
                    : quote.signerName ? tq.signedOnlineBy(quote.signerName) : tq.confirmedOnline}
            </InfoRow>
            {quote.acceptedBy && quote.acceptedVia !== 'online' && <InfoRow label={t.quoteStatus.acceptedByLabel}>{quote.acceptedBy}</InfoRow>}
            {quote.acceptanceNote && <InfoRow label={t.quoteStatus.noteLabel}><span className="whitespace-pre-wrap">{quote.acceptanceNote}</span></InfoRow>}
            {quote.acceptanceFileUrl && (
              <InfoRow label={t.quoteStatus.proof}>
                <a href={quote.acceptanceFileUrl} target="_blank" rel="noopener noreferrer" className="text-signal hover:underline">{quote.acceptanceFileName || 'File'}</a>
              </InfoRow>
            )}
            <InfoRow label={tq.signedPdf}>
              {quote.signedPdfUrl ? (
                <a href={quote.signedPdfUrl} target="_blank" rel="noopener noreferrer" className="text-signal hover:underline">{quote.signedPdfName || 'PDF'}</a>
              ) : '—'}
            </InfoRow>
          </InfoSection>

          <InfoSection title={tq.sections.linked}>
            <InfoRow label={tq.invoices}>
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
            <InfoRow label={tq.receipts}>
              {receipts.length ? (
                <span className="flex flex-col gap-1">
                  {receipts.map((r) => (
                    <Link key={r.id} href={`/admin/receipts/${r.id}`} className="font-mono text-signal hover:underline">{r.number}</Link>
                  ))}
                </span>
              ) : '—'}
            </InfoRow>
            <InfoRow label={tq.orders}>
              {orders.length ? (
                <span className="flex flex-col gap-1">
                  {orders.map((o) => (
                    <span key={o.id} className="flex items-center gap-2">
                      <Link href={`/admin/orders/${o.id}`} className="font-mono text-signal hover:underline">{orderRef(o.id)}</Link>
                      <StatusBadge kind="order" status={o.status} lang={lang} />
                    </span>
                  ))}
                </span>
              ) : '—'}
            </InfoRow>
          </InfoSection>
        </div>

        <div className={card}>
          <DocTimeline events={timeline} lang={lang} />
        </div>
      </div>

      {/* Working sections */}
      <details className={card} open={quote.status === 'draft'}>
        <summary className={sectionSummary}>
          <span>{tq.detailsSection} <span className="text-xs font-normal text-text-muted">· {editable ? tq.detailsHintEdit : tq.detailsHintLocked}</span></span>
          <span className="text-xs text-signal">{editable ? t.common.edit : t.common.view}</span>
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

      <details id="purchase-orders" className={card} open={purchaseOrders.length > 0 || (quote.paymentTermsKind === 'po' && quote.status !== 'cancelled')}>
        <summary className={sectionSummary}>
          <span>
            {t.po.title}
            {purchaseOrders.length > 0 && <span className="text-xs font-normal text-text-muted"> · {purchaseOrders.map((p) => p.number).join(', ')}</span>}
          </span>
          <span className="text-xs text-signal">{purchaseOrders.length ? t.common.view : t.common.record}</span>
        </summary>
        <div className="mt-5">
          <QuotePoSection
            quoteId={quote.id}
            quoteNumber={quote.number}
            quoteStatus={quote.status}
            currency={quote.currency}
            legacyPoNumber={quote.poNumber}
            pos={purchaseOrders.map((p) => ({
              id: p.id,
              number: p.number,
              status: p.status,
              issuedOn: p.issuedOn?.toISOString() ?? null,
              amount: p.amount,
              stagesDone: p.stages.filter((s) => s.status === 'completed').length,
              stagesTotal: p.stages.length,
              files: p._count.attachments,
            }))}
          />
        </div>
      </details>

      <details className={card}>
        <summary className={sectionSummary}>
          <span>{tq.issuerSection} {quote.issuerName && <span className="text-xs font-normal text-text-muted">· {quote.issuerName}{quote.issuerChop ? ` · ${tq.chop}` : ''}</span>}</span>
          <span className="text-xs text-signal">{t.common.open}</span>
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

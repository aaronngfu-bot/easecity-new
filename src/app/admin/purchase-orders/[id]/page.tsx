export const revalidate = 0

import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { docEvents } from '@/lib/doc-events'
import { formatMoney } from '@/lib/line-items'
import { StatusBadge, invoiceDisplayStatus, statusHint } from '@/components/admin/DocStatus'
import { DocTimeline } from '@/components/admin/DocTimeline'
import { InfoRow, InfoSection } from '@/components/admin/InfoList'
import { PoDocuments, PoHeaderActions, PoStages } from '@/components/admin/po/PoDetail'

const card = 'rounded-lg border border-border bg-bg-surface p-6'

export default async function PurchaseOrderPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { lang, t } = getAdminT()
  const tp = t.po

  const po = await prisma.purchaseOrder.findUnique({
    where: { id: params.id },
    include: {
      quote: { select: { id: true, number: true, clientName: true, clientEmail: true, clientPhone: true, status: true, validUntil: true } },
      stages: { orderBy: { position: 'asc' } },
      attachments: { orderBy: { createdAt: 'desc' } },
    },
  })
  if (!po) notFound()

  const [events, invoices] = await Promise.all([
    docEvents('po', po.id),
    prisma.invoice.findMany({
      where: { id: { in: po.stages.flatMap((s) => (s.invoiceId ? [s.invoiceId] : [])) } },
      select: { id: true, number: true, status: true, dueDate: true },
    }),
  ])
  const invoiceById = new Map(invoices.map((i) => [i.id, i]))
  const cur = po.currency.toUpperCase()
  const done = po.stages.filter((s) => s.status === 'completed').length
  const staged = po.stages.reduce((sum, s) => sum + (s.amount ?? 0), 0)
  const createdBy = events.find((e) => e.action === 'created')?.actorName
  const iso = (d: Date | null) => d?.toISOString() ?? null

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label-mono mb-2 text-signal">
            <Link href="/admin/purchase-orders" className="hover:underline">ADMIN.PURCHASE_ORDERS</Link>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-text-primary">{po.number}</h1>
            <StatusBadge kind="po" status={po.status} lang={lang} size="md" />
          </div>
          <p className="mt-1 text-base text-text-primary">{po.quote.clientName}</p>
          <p className="mt-0.5 text-xs text-text-muted">{statusHint('po', po.status, lang)}</p>
        </div>
        <PoHeaderActions po={{ id: po.id, number: po.number, status: po.status, issuedOn: iso(po.issuedOn), amount: po.amount, note: po.note, currency: po.currency }} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="space-y-6">
          <div className={`${card} grid gap-6 sm:grid-cols-2`}>
            <InfoSection title={tp.sections.details}>
              <InfoRow label={tp.quotation}>
                <Link href={`/admin/quotes/${po.quote.id}`} className="font-mono text-signal hover:underline">{po.quote.number}</Link>
              </InfoRow>
              <InfoRow label={tp.issuedOn}>{po.issuedOn ? adminDate(po.issuedOn, lang) : '—'}</InfoRow>
              <InfoRow label={tp.col.amount}>
                {po.amount != null ? <span className="font-semibold tabular-nums">{cur} {formatMoney(po.amount)}</span> : <span className="text-text-muted">{tp.notStated}</span>}
                {staged > 0 && po.amount != null && staged !== po.amount && (
                  <span className="block text-xs text-status-warning">{tp.sections.stages}: {cur} {formatMoney(staged)}</span>
                )}
              </InfoRow>
              <InfoRow label={tp.recordedOn}>
                {adminDate(po.createdAt, lang)}{createdBy && <span className="text-text-muted"> · {createdBy}</span>}
              </InfoRow>
              {po.note && <InfoRow label={tp.note}><span className="whitespace-pre-wrap">{po.note}</span></InfoRow>}
            </InfoSection>
            <InfoSection title={tp.col.client}>
              <InfoRow label={t.quote.companyName}>{po.quote.clientName}</InfoRow>
              <InfoRow label={t.common.email}>
                {po.quote.clientEmail ? <a href={`mailto:${po.quote.clientEmail}`} className="text-signal hover:underline">{po.quote.clientEmail}</a> : '—'}
              </InfoRow>
              <InfoRow label={t.common.phone}>{po.quote.clientPhone || '—'}</InfoRow>
              <InfoRow label={tp.col.progress}>
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <span className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-bg-elevated" aria-hidden>
                    <span className="block h-full rounded-full bg-status-success" style={{ width: `${po.stages.length ? (done / po.stages.length) * 100 : 0}%` }} />
                  </span>
                  {tp.progress(done, po.stages.length)}
                </span>
              </InfoRow>
            </InfoSection>
          </div>

          <div className={card}>
            <PoStages
              poId={po.id}
              poNumber={po.number}
              poStatus={po.status}
              currency={po.currency}
              files={po.attachments.map((f) => ({ id: f.id, name: f.name, url: f.url, kind: f.kind, stageId: f.stageId, size: f.size, uploadedBy: f.uploadedBy, createdAt: f.createdAt.toISOString() }))}
              stages={po.stages.map((s) => {
                const inv = s.invoiceId ? invoiceById.get(s.invoiceId) : undefined
                return {
                  id: s.id, title: s.title, description: s.description, amount: s.amount, dueDate: iso(s.dueDate), status: s.status,
                  deliveredAt: iso(s.deliveredAt), deliveryNote: s.deliveryNote, completedAt: iso(s.completedAt), confirmedBy: s.confirmedBy, confirmationText: s.confirmationText,
                  invoice: inv ? { id: inv.id, number: inv.number, status: invoiceDisplayStatus(inv.status, inv.dueDate) } : null,
                }
              })}
            />
          </div>

          <div className={card}>
            <PoDocuments
              poId={po.id}
              poNumber={po.number}
              stages={po.stages.map((s) => ({ id: s.id, title: s.title }))}
              files={po.attachments.map((f) => ({ id: f.id, name: f.name, url: f.url, kind: f.kind, stageId: f.stageId, size: f.size, uploadedBy: f.uploadedBy, createdAt: f.createdAt.toISOString() }))}
            />
          </div>
        </div>

        <div className={card}>
          <DocTimeline events={events} lang={lang} />
        </div>
      </div>
    </div>
  )
}

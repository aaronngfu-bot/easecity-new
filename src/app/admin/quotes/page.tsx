export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { QuoteActions } from '@/components/admin/QuoteActions'
import { StatusBadge, quoteDisplayStatus } from '@/components/admin/DocStatus'
import { creators } from '@/lib/doc-events'
import { formatMoney, lineItemsTotal, readLineItems } from '@/lib/line-items'

/**
 * Admin quotes list. The full quote funnel (create → send → accept →
 * invoice → receipt) lives under here; see actions/quotes.ts.
 */
const th = 'px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'
const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Hong_Kong' })

export default async function AdminQuotesPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')

  const quotes = await prisma.quote.findMany({ orderBy: { createdAt: 'desc' } })
  const createdBy = await creators('quote', quotes.map((q) => q.id))
  const open = quotes.filter((q) => ['draft', 'sent'].includes(quoteDisplayStatus(q.status, q.validUntil))).length
  const accepted = quotes.filter((q) => q.status === 'confirmed').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.QUOTES</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">Quotes 報價單</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {quotes.length} in total · {open} awaiting the client · {accepted} accepted, not yet invoiced
          </p>
        </div>
        <Link
          href="/admin/quotes/new"
          className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25"
        >
          + New quote
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>Quote</th>
                <th className={th}>Client</th>
                <th className={`${th} text-right`}>Total</th>
                <th className={th}>Status</th>
                <th className={th}>Valid until</th>
                <th className={th}>Created</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {quotes.map((q) => {
                const status = quoteDisplayStatus(q.status, q.validUntil)
                return (
                  <tr key={q.id} className="transition-colors hover:bg-bg-void/60">
                    <td className="px-4 py-4">
                      <Link href={`/admin/quotes/${q.id}`} className="font-mono text-xs text-text-primary hover:text-signal">{q.number}</Link>
                      {q.poNumber && <p className="mt-0.5 font-mono text-[11px] text-text-muted">PO {q.poNumber}</p>}
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-sm text-text-primary">{q.clientName}</p>
                      <p className="text-xs text-text-muted">
                        {q.clientEmail || '—'}{q.clientPhone && <> · {q.clientPhone}</>}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right text-sm tabular-nums text-text-primary">
                      {q.currency.toUpperCase()} {formatMoney(lineItemsTotal(readLineItems(q.items)))}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge kind="quote" status={status} />
                        {q.paymentTermsKind === 'po' && <span className="rounded-sm border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-text-muted" title="Approved corporate client — accepts by purchase order">PO client</span>}
                        {q.signedAt && <span className="rounded-sm border border-status-success/25 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-status-success" title={`Signed by ${q.signerName ?? ''}`}>signed</span>}
                        {q.signedPdfUrl && (
                          <a href={q.signedPdfUrl} target="_blank" rel="noopener noreferrer" className="rounded-sm border border-signal/25 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-signal" title="Client returned a signed PDF">PDF ↩</a>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm text-text-secondary">{q.validUntil ? day(q.validUntil) : '—'}</td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <p className="text-sm text-text-secondary">{day(q.createdAt)}</p>
                      <p className="text-xs text-text-muted">{createdBy.get(q.id) ?? '—'}</p>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <QuoteActions id={q.id} number={q.number} status={q.status} clientEmail={q.clientEmail} variant="row" />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {quotes.length === 0 && (
          <div className="p-8 text-center text-sm text-text-muted">No quotes yet — create the first one</div>
        )}
      </div>
    </div>
  )
}

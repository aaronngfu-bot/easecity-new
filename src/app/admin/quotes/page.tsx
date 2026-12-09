export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { QuoteActions } from '@/components/admin/QuoteActions'
import { StatusBadge, quoteDisplayStatus } from '@/components/admin/DocStatus'
import { StatusFilter, pickStatus, countBy } from '@/components/admin/StatusFilter'
import { creators } from '@/lib/doc-events'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { formatMoney, lineItemsTotal, readLineItems } from '@/lib/line-items'

/**
 * Admin quotes list. The full quote funnel (create → send → accept →
 * invoice → receipt) lives under here; see actions/quotes.ts.
 */
const th = 'px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'
const tag = 'whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em]'

export default async function AdminQuotesPage({ searchParams }: { searchParams: { status?: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { lang, t } = getAdminT()

  const all = await prisma.quote.findMany({ orderBy: { createdAt: 'desc' } })
  const statusOf = new Map(all.map((q) => [q.id, quoteDisplayStatus(q.status, q.validUntil)]))
  const counts = countBy(all.map((q) => statusOf.get(q.id)!))
  const filter = pickStatus('quote', searchParams.status)
  const quotes = filter ? all.filter((q) => statusOf.get(q.id) === filter) : all
  const createdBy = await creators('quote', quotes.map((q) => q.id))
  const open = (counts.draft ?? 0) + (counts.sent ?? 0)
  const accepted = counts.confirmed ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.QUOTES</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{t.quote.listTitle}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t.quote.summary(all.length, open, accepted)}</p>
        </div>
        <Link
          href="/admin/quotes/new"
          className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25"
        >
          {t.quote.newQuote}
        </Link>
      </div>

      <StatusFilter kind="quote" lang={lang} counts={counts} active={filter} basePath="/admin/quotes" />

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>{t.quote.col.quote}</th>
                <th className={th}>{t.common.client}</th>
                <th className={`${th} text-right`}>{t.common.total}</th>
                <th className={th}>{t.common.status}</th>
                <th className={th}>{t.quote.col.validUntil}</th>
                <th className={th}>{t.common.created}</th>
                <th className={`${th} text-right`}>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {quotes.map((q) => {
                const status = statusOf.get(q.id)!
                const by = createdBy.get(q.id)
                return (
                  <tr key={q.id} className="transition-colors hover:bg-bg-void/60">
                    <td className="whitespace-nowrap px-4 py-4">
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
                        <StatusBadge kind="quote" status={status} lang={lang} />
                        {q.paymentTermsKind === 'po' && <span className={`${tag} border-border text-text-muted`} title={t.quote.poClientHint}>{t.quote.poClient}</span>}
                        {q.signedAt && <span className={`${tag} border-status-success/25 text-status-success`} title={q.signerName ?? ''}>{t.quote.signed}</span>}
                        {q.signedPdfUrl && (
                          <a href={q.signedPdfUrl} target="_blank" rel="noopener noreferrer" className={`${tag} border-signal/25 text-signal`}>{t.quote.signedPdf}</a>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm text-text-secondary">{q.validUntil ? adminDate(q.validUntil, lang) : '—'}</td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <p className="text-sm text-text-secondary">{adminDate(q.createdAt, lang)}</p>
                      {by && <p className="text-xs text-text-muted">{by}</p>}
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
        {quotes.length === 0 && <div className="p-8 text-center text-sm text-text-muted">{filter ? t.statusGuide.noMatch : t.quote.empty}</div>}
      </div>
    </div>
  )
}

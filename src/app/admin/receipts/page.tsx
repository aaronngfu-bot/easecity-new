export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { formatMoney } from '@/lib/line-items'
import { creators } from '@/lib/doc-events'
import { receiptMethod } from '@/lib/receipt-meta'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { StatusBadge } from '@/components/admin/DocStatus'
import { StatusFilter, pickStatus, countBy } from '@/components/admin/StatusFilter'
import { ReceiptActions } from '@/components/admin/ReceiptActions'

/**
 * Admin receipts list. Stripe payments create receipts automatically
 * (webhook); offline settlements are issued from an invoice, quote or order,
 * or created here.
 */
const th = 'px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

export default async function AdminReceiptsPage({ searchParams }: { searchParams: { status?: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { lang, t } = getAdminT()

  const all = await prisma.receipt.findMany({ orderBy: { issuedAt: 'desc' } })
  const counts = countBy(all.map((r) => r.status))
  const filter = pickStatus('receipt', searchParams.status)
  const receipts = filter ? all.filter((r) => r.status === filter) : all
  const createdBy = await creators('receipt', receipts.map((r) => r.id))
  const valid = all.filter((r) => r.status !== 'void')
  const [invoices, quotes] = await Promise.all([
    prisma.invoice.findMany({ where: { id: { in: receipts.flatMap((r) => (r.invoiceId ? [r.invoiceId] : [])) } }, select: { id: true, number: true } }),
    prisma.quote.findMany({ where: { id: { in: receipts.flatMap((r) => (r.quoteId ? [r.quoteId] : [])) } }, select: { id: true, number: true } }),
  ])
  const invoiceNo = new Map(invoices.map((i) => [i.id, i.number]))
  const quoteNo = new Map(quotes.map((q) => [q.id, q.number]))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.RECEIPTS</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{t.receipt.listTitle}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t.receipt.summary(valid.length)}</p>
        </div>
        <Link
          href="/admin/receipts/new"
          className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25"
        >
          {t.receipt.newReceipt}
        </Link>
      </div>

      <StatusFilter kind="receipt" lang={lang} counts={counts} active={filter} basePath="/admin/receipts" />

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>{t.receipt.col.receipt}</th>
                <th className={th}>{t.common.client}</th>
                <th className={`${th} text-right`}>{t.common.amount}</th>
                <th className={th}>{t.receipt.col.method}</th>
                <th className={th}>{t.common.status}</th>
                <th className={th}>{t.receipt.received}</th>
                <th className={`${th} text-right`}>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {receipts.map((r) => {
                const ref = (r.invoiceId && invoiceNo.get(r.invoiceId)) || (r.quoteId && quoteNo.get(r.quoteId)) || null
                const isVoid = r.status === 'void'
                const by = createdBy.get(r.id) ?? (r.source === 'stripe' ? t.receipt.sourceStripe : null)
                return (
                  <tr key={r.id} className={`transition-colors hover:bg-bg-void/60 ${isVoid ? 'opacity-60' : ''}`}>
                    <td className="whitespace-nowrap px-4 py-4">
                      <Link href={`/admin/receipts/${r.id}`} className={`font-mono text-xs text-text-primary hover:text-signal ${isVoid ? 'line-through' : ''}`}>{r.number}</Link>
                      {ref && <p className="mt-0.5 font-mono text-[11px] text-text-muted">{ref}</p>}
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-sm text-text-primary">{r.clientName}</p>
                      <p className="text-xs text-text-muted">{r.clientEmail || '—'}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right text-sm tabular-nums text-text-primary">
                      {r.currency.toUpperCase()} {formatMoney(r.amount)}
                    </td>
                    <td className="px-4 py-4 text-xs text-text-secondary">{t.methods[receiptMethod(r)] ?? receiptMethod(r)}</td>
                    <td className="px-4 py-4"><StatusBadge kind="receipt" status={r.status} lang={lang} /></td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <p className="text-sm text-text-secondary">{adminDate(r.issuedAt, lang)}</p>
                      {by && <p className="text-xs text-text-muted">{by}</p>}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <ReceiptActions id={r.id} number={r.number} status={r.status} clientEmail={r.clientEmail} variant="row" />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {receipts.length === 0 && <div className="p-8 text-center text-sm text-text-muted">{filter ? t.statusGuide.noMatch : t.receipt.empty}</div>}
      </div>
    </div>
  )
}

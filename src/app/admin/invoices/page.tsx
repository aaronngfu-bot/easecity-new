export const revalidate = 0

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { formatMoney, lineItemsTotal, readLineItems } from '@/lib/line-items'
import { InvoiceActions } from '@/components/admin/InvoiceActions'
import { StatusBadge, invoiceDisplayStatus } from '@/components/admin/DocStatus'
import { creators } from '@/lib/doc-events'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'

/**
 * Admin invoices. Flow when a client accepts without signing the quote:
 * quote → Invoice (here) → payment → receipt issued from the invoice row.
 */
export default async function AdminInvoicesPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { lang, t } = getAdminT()

  const [invoices, receipted] = await Promise.all([
    prisma.invoice.findMany({ orderBy: { issuedAt: 'desc' } }),
    prisma.receipt.findMany({ where: { invoiceId: { not: null }, status: { not: 'void' } }, select: { invoiceId: true } }),
  ])
  const hasReceipt = new Set(receipted.map((r) => r.invoiceId))
  const createdBy = await creators('invoice', invoices.map((i) => i.id))
  const fmt = (d: Date) => adminDate(d, lang)
  const outstanding = invoices.filter((i) => i.status === 'sent')
  const overdueCount = outstanding.filter((i) => invoiceDisplayStatus(i.status, i.dueDate) === 'overdue').length
  const th = 'px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.INVOICES</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{t.invoice.listTitle}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t.invoice.summary(invoices.length, outstanding.length, overdueCount)}</p>
        </div>
        <Link
          href="/admin/invoices/new"
          className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25"
        >
          {t.invoice.newInvoice}
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>{t.invoice.col.invoice}</th>
                <th className={th}>{t.common.client}</th>
                <th className={`${th} text-right`}>{t.common.amount}</th>
                <th className={th}>{t.common.status}</th>
                <th className={th}>{t.invoice.col.issued}</th>
                <th className={th}>{t.invoice.col.due}</th>
                <th className={th}>{t.common.createdBy}</th>
                <th className={`${th} text-right`}>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoices.map((inv) => {
                const shown = invoiceDisplayStatus(inv.status, inv.dueDate)
                return (
                  <tr key={inv.id} className="transition-colors hover:bg-bg-void/60">
                    <td className="px-4 py-4">
                      <Link href={`/admin/invoices/${inv.id}`} className="font-mono text-xs text-text-primary hover:text-signal">{inv.number}</Link>
                      {inv.poNumber && <p className="mt-0.5 font-mono text-[11px] text-text-muted">PO {inv.poNumber}</p>}
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-sm text-text-primary">{inv.clientName}</p>
                      <p className="text-xs text-text-muted">{inv.clientEmail || '—'}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right text-sm tabular-nums text-text-primary">
                      {inv.currency.toUpperCase()} {formatMoney(lineItemsTotal(readLineItems(inv.items)))}
                    </td>
                    <td className="px-4 py-4"><StatusBadge kind="invoice" status={shown} lang={lang} /></td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm text-text-secondary">{fmt(inv.issuedAt)}</td>
                    <td className={`whitespace-nowrap px-4 py-4 text-sm ${shown === 'overdue' ? 'text-status-danger' : 'text-text-secondary'}`}>{inv.dueDate ? fmt(inv.dueDate) : '—'}</td>
                    <td className="px-4 py-4 text-xs text-text-muted">{createdBy.get(inv.id) ?? '—'}</td>
                    <td className="px-4 py-4 text-right">
                      <InvoiceActions id={inv.id} number={inv.number} status={inv.status} clientEmail={inv.clientEmail} hasReceipt={hasReceipt.has(inv.id)} variant="row" />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {invoices.length === 0 && (
          <div className="p-8 text-center text-sm text-text-muted">{t.invoice.empty}</div>
        )}
      </div>
    </div>
  )
}

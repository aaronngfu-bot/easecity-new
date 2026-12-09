export const revalidate = 0

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { formatMoney, lineItemsTotal, readLineItems } from '@/lib/line-items'
import { InvoiceRowActions } from '@/components/admin/InvoiceRowActions'

/**
 * Admin invoices. Flow when a client accepts without signing the quote:
 * quote → Invoice (here) → payment → receipt issued from the invoice row.
 */
export default async function AdminInvoicesPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')

  const [invoices, receipted] = await Promise.all([
    prisma.invoice.findMany({ orderBy: { issuedAt: 'desc' } }),
    prisma.receipt.findMany({ where: { invoiceId: { not: null } }, select: { invoiceId: true } }),
  ])
  const hasReceipt = new Set(receipted.map((r) => r.invoiceId))
  const now = new Date()
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  const statusStyle: Record<string, string> = {
    draft: 'bg-bg-elevated text-text-muted border-border',
    sent: 'bg-signal/10 text-signal border-signal/25',
    overdue: 'bg-status-warning/10 text-status-warning border-status-warning/25',
    paid: 'bg-status-success/15 text-status-success border-status-success/25',
    void: 'bg-status-danger/10 text-status-danger border-status-danger/25',
  }
  const th = 'px-5 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.INVOICES</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">Invoices</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {invoices.length} invoices · create one from a quote or order, or start blank
          </p>
        </div>
        <Link
          href="/admin/invoices/new"
          className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25"
        >
          + New invoice
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>Number</th>
                <th className={th}>Client</th>
                <th className={th}>Amount</th>
                <th className={th}>Status</th>
                <th className={th}>Issued</th>
                <th className={th}>Due</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoices.map((inv) => {
                const overdue = inv.status === 'sent' && inv.dueDate && inv.dueDate < now
                const shown = overdue ? 'overdue' : inv.status
                return (
                  <tr key={inv.id} className="transition-colors hover:bg-bg-void/60">
                    <td className="px-5 py-4 font-mono text-xs text-text-primary">
                      <Link href={`/admin/invoices/${inv.id}`} className="hover:text-signal">{inv.number}</Link>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm text-text-primary">{inv.clientName}</p>
                      <p className="text-xs text-text-muted">{inv.clientEmail || '—'}</p>
                    </td>
                    <td className="px-5 py-4 text-sm text-text-primary">
                      {formatMoney(lineItemsTotal(readLineItems(inv.items)))} {inv.currency.toUpperCase()}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${statusStyle[shown] || statusStyle.draft}`}>
                        {shown}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-text-secondary">{fmt(inv.issuedAt)}</td>
                    <td className="px-5 py-4 text-sm text-text-secondary">{inv.dueDate ? fmt(inv.dueDate) : '—'}</td>
                    <td className="px-5 py-4 text-right">
                      <InvoiceRowActions id={inv.id} status={inv.status} clientEmail={inv.clientEmail} hasReceipt={hasReceipt.has(inv.id)} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {invoices.length === 0 && (
          <div className="p-8 text-center text-sm text-text-muted">
            No invoices yet — use “Invoice” on a quote, or create one here
          </div>
        )}
      </div>
    </div>
  )
}

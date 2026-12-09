export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { orderClient } from '@/lib/order-client'
import { formatMoney } from '@/lib/line-items'
import { CreateInvoiceButton, DeleteDocButton } from '@/components/admin/DocActions'

export default async function AdminOrdersPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }

  const orders = await prisma.order.findMany({
    orderBy: { createdAt: 'desc' },
    include: { user: { select: { name: true, email: true } } },
  })
  const th = 'px-5 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.ORDERS</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">Orders</h1>
          <p className="mt-1 text-sm text-text-secondary">{orders.length} orders · online, from confirmed quotes, or recorded here</p>
        </div>
        <Link
          href="/admin/orders/new"
          className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25"
        >
          + New order
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>Client</th>
                <th className={th}>Amount</th>
                <th className={th}>Status</th>
                <th className={th}>Source</th>
                <th className={th}>Date</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => {
                const client = orderClient(order)
                return (
                  <tr key={order.id} className="transition-colors hover:bg-bg-void/60">
                    <td className="px-5 py-4">
                      <Link href={`/admin/orders/${order.id}`} className="text-sm text-text-primary hover:text-signal">{client.name}</Link>
                      <p className="text-xs text-text-muted">{client.email || '—'}</p>
                    </td>
                    <td className="px-5 py-4 text-sm text-text-primary">
                      {formatMoney(order.amount)} {order.currency.toUpperCase()}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-5 py-4 font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">{client.source}</td>
                    <td className="px-5 py-4 text-sm text-text-secondary">
                      {new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-3 text-xs">
                        <Link href={`/admin/orders/${order.id}`} className="text-signal transition-colors hover:text-signal-light">Details</Link>
                        <CreateInvoiceButton orderId={order.id} />
                        <DeleteDocButton kind="order" id={order.id} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {orders.length === 0 && (
          <div className="p-8 text-center text-sm text-text-muted">No orders yet</div>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const s: Record<string, string> = {
    paid: 'bg-status-success/15 text-status-success border-status-success/25',
    completed: 'bg-status-success/15 text-status-success border-status-success/25',
    fulfilled: 'bg-status-info/15 text-status-info border-status-info/25',
    pending_payment: 'bg-status-warning/15 text-status-warning border-status-warning/25',
    created: 'bg-bg-elevated/50 text-text-muted border-border',
    expired: 'bg-status-danger/15 text-status-danger border-status-danger/25',
    cancelled: 'bg-status-danger/15 text-status-danger border-status-danger/25',
    refunded: 'bg-accent-purple/15 text-accent-purple border-accent-purple/25',
  }
  return (
    <span className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${s[status] || s.created}`}>
      {status.replace('_', ' ')}
    </span>
  )
}

export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { orderClient, orderRef } from '@/lib/order-client'
import { formatMoney } from '@/lib/line-items'
import { creators } from '@/lib/doc-events'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { StatusBadge } from '@/components/admin/DocStatus'
import { StatusFilter, pickStatus, countBy } from '@/components/admin/StatusFilter'
import { OrderActions } from '@/components/admin/OrderActions'

/** Admin orders: online checkouts, orders from accepted quotes, and orders
 *  recorded by staff (phone / WhatsApp / walk-in). */
const th = 'px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

export default async function AdminOrdersPage({ searchParams }: { searchParams: { status?: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { lang, t } = getAdminT()

  const [all, receipted] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { name: true, email: true } }, quote: { select: { number: true, clientPhone: true } } },
    }),
    prisma.receipt.findMany({ where: { orderId: { not: null }, status: { not: 'void' } }, select: { orderId: true } }),
  ])
  const hasReceipt = new Set(receipted.map((r) => r.orderId))
  const counts = countBy(all.map((o) => o.status))
  const filter = pickStatus('order', searchParams.status)
  const orders = filter ? all.filter((o) => o.status === filter) : all
  const createdBy = await creators('order', orders.map((o) => o.id))
  const unpaid = (counts.created ?? 0) + (counts.pending_payment ?? 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.ORDERS</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{t.order.listTitle}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t.order.summary(all.length, unpaid)}</p>
        </div>
        <Link
          href="/admin/orders/new"
          className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25"
        >
          {t.order.newOrder}
        </Link>
      </div>

      <StatusFilter kind="order" lang={lang} counts={counts} active={filter} basePath="/admin/orders" />

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>{t.order.col.order}</th>
                <th className={th}>{t.common.client}</th>
                <th className={`${th} text-right`}>{t.common.amount}</th>
                <th className={th}>{t.common.status}</th>
                <th className={th}>{t.common.source}</th>
                <th className={th}>{t.common.created}</th>
                <th className={`${th} text-right`}>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => {
                const client = orderClient(order)
                const phone = client.phone ?? order.quote?.clientPhone ?? null
                const by = createdBy.get(order.id) ?? (client.source === 'manual' ? null : t.order.sources[client.source] ?? null)
                return (
                  <tr key={order.id} className="transition-colors hover:bg-bg-void/60">
                    <td className="whitespace-nowrap px-4 py-4">
                      <Link href={`/admin/orders/${order.id}`} className="font-mono text-xs text-text-primary hover:text-signal">{orderRef(order.id)}</Link>
                      {order.quote && <p className="mt-0.5 font-mono text-[11px] text-text-muted">{order.quote.number}</p>}
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-sm text-text-primary">{client.name}</p>
                      <p className="text-xs text-text-muted">{client.email || '—'}{phone && <> · {phone}</>}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right text-sm tabular-nums text-text-primary">
                      {order.currency.toUpperCase()} {formatMoney(order.amount)}
                    </td>
                    <td className="px-4 py-4"><StatusBadge kind="order" status={order.status} lang={lang} /></td>
                    <td className="px-4 py-4 text-xs text-text-secondary">{t.order.sources[client.source] ?? client.source}</td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <p className="text-sm text-text-secondary">{adminDate(order.createdAt, lang)}</p>
                      {by && <p className="text-xs text-text-muted">{by}</p>}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <OrderActions id={order.id} label={orderRef(order.id)} status={order.status} hasReceipt={hasReceipt.has(order.id)} variant="row" />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {orders.length === 0 && <div className="p-8 text-center text-sm text-text-muted">{filter ? t.statusGuide.noMatch : t.order.empty}</div>}
      </div>
    </div>
  )
}

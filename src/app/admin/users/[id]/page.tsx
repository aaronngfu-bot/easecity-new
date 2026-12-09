export const revalidate = 0

import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { formatMoney } from '@/lib/line-items'
import { orderRef } from '@/lib/order-client'
import { StatusBadge } from '@/components/admin/DocStatus'
import { RoleBadge, UserStatusBadge } from '../badges'
import { UserRoleForm } from './UserRoleForm'

export default async function AdminUserDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }
  const { lang, t } = getAdminT()
  const tu = t.users

  const user = await prisma.user.findUnique({
    where: { id: params.id },
    include: {
      orders: { orderBy: { createdAt: 'desc' }, take: 10 },
      _count: { select: { orders: true, auditLogs: true, conversations: true } },
    },
  })

  if (!user) notFound()

  const field = (label: string, value: React.ReactNode) => (
    <div>
      <p className="mb-1 text-xs text-text-muted">{label}</p>
      <div className="text-sm text-text-primary">{value}</div>
    </div>
  )

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1 text-xs text-text-muted transition-colors hover:text-signal">
        {tu.back}
      </Link>

      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.USER</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{user.name || user.email}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <RoleBadge role={user.role} t={tu} />
          <UserStatusBadge status={user.status} t={tu} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-lg border border-border bg-bg-surface p-6">
            <h2 className="mb-4 font-display text-sm font-semibold text-text-primary">{tu.profile}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {field(tu.name, user.name || '—')}
              {field(t.common.email, <a href={`mailto:${user.email}`} className="hover:text-signal">{user.email}</a>)}
              {field(tu.joined, adminDate(user.createdAt, lang))}
              {field(tu.signIn, user.hashedPassword ? tu.password : tu.oauth)}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
            <div className="border-b border-border px-5 py-4">
              <h2 className="font-display text-sm font-semibold text-text-primary">{tu.recentOrders}</h2>
            </div>
            {user.orders.length === 0 ? (
              <div className="p-6 text-center text-sm text-text-muted">{tu.noOrders}</div>
            ) : (
              <div className="divide-y divide-border">
                {user.orders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/admin/orders/${order.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-bg-void/60"
                  >
                    <div>
                      <p className="font-mono text-xs text-text-primary">{orderRef(order.id)}</p>
                      <p className="text-xs text-text-muted">{adminDate(order.createdAt, lang)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="whitespace-nowrap text-sm tabular-nums text-text-secondary">
                        {order.currency.toUpperCase()} {formatMoney(order.amount)}
                      </span>
                      <StatusBadge kind="order" status={order.status} lang={lang} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-3 rounded-lg border border-border bg-bg-surface p-6">
            <h2 className="font-display text-sm font-semibold text-text-primary">{tu.activity}</h2>
            {[
              [tu.orders, user._count.orders],
              [tu.conversations, user._count.conversations],
              [tu.auditEvents, user._count.auditLogs],
            ].map(([label, n]) => (
              <div key={label} className="flex justify-between">
                <span className="text-xs text-text-muted">{label}</span>
                <span className="text-sm font-medium tabular-nums text-text-primary">{n}</span>
              </div>
            ))}
          </div>

          <UserRoleForm
            userId={user.id}
            currentRole={user.role}
            currentStatus={user.status}
            actorRole={session.user.role}
            isSelf={user.id === session.user.id}
          />
        </div>
      </div>
    </div>
  )
}

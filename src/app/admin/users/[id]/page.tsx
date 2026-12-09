export const revalidate = 0

import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { canManageAccount, isAdmin, isSuperAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { formatMoney } from '@/lib/line-items'
import { orderRef } from '@/lib/order-client'
import { StatusBadge } from '@/components/admin/DocStatus'
import { RoleBadge, UserStatusBadge } from '../badges'
import { UserRoleForm } from './UserRoleForm'
import { DeleteUserPanel, PasswordPanel, ProfileCard } from './AccountPanels'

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

  const isSelf = user.id === session.user.id
  const canManage = !isSelf && canManageAccount(session.user.role, user.role)
  const displayName = user.name || user.email
  const deleteBlocked = !isSuperAdmin(session.user.role)
    ? tu.deleteSuperOnly
    : user._count.orders || user._count.auditLogs ? tu.deleteBlocked : null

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
          <ProfileCard
            userId={user.id}
            name={user.name}
            email={user.email}
            canEdit={isSelf || canManage}
            rows={[
              { label: tu.name, value: user.name || '—' },
              { label: t.common.email, value: <a href={`mailto:${user.email}`} className="hover:text-signal">{user.email}</a> },
              { label: tu.joined, value: adminDate(user.createdAt, lang) },
              { label: tu.signIn, value: user.hashedPassword ? tu.password : tu.oauth },
            ]}
          />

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
            isSelf={isSelf}
          />

          {isSelf ? (
            <div className="rounded-lg border border-border bg-bg-surface p-6 text-xs leading-relaxed text-text-muted">
              {tu.ownAccountNote}{' '}
              <Link href="/admin/account" className="font-medium text-signal hover:text-signal-light">{tu.myAccount} →</Link>
            </div>
          ) : canManage ? (
            <PasswordPanel userId={user.id} displayName={displayName} hasPassword={!!user.hashedPassword} />
          ) : (
            <p className="rounded-lg border border-border bg-bg-surface p-6 text-xs leading-relaxed text-text-muted">{tu.credentialsLocked}</p>
          )}

          {!isSelf && <DeleteUserPanel userId={user.id} displayName={displayName} blockedReason={deleteBlocked} />}
        </div>
      </div>
    </div>
  )
}

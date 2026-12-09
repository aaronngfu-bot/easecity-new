export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { RoleBadge, UserStatusBadge } from './badges'

const th = 'px-5 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

export default async function AdminUsersPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }
  const { lang, t } = getAdminT()
  const tu = t.users

  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
      _count: { select: { orders: true } },
    },
  })
  const admins = users.filter((u) => isAdmin(u.role)).length

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.USERS</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{tu.title}</h1>
        <p className="mt-1 text-sm text-text-secondary">{tu.summary(users.length, admins)}</p>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>{tu.col.user}</th>
                <th className={th}>{tu.col.role}</th>
                <th className={th}>{tu.col.status}</th>
                <th className={`${th} text-right`}>{tu.col.orders}</th>
                <th className={th}>{tu.col.joined}</th>
                <th className={`${th} text-right`}>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((user) => (
                <tr key={user.id} className="transition-colors hover:bg-bg-void/60">
                  <td className="px-5 py-4">
                    <Link href={`/admin/users/${user.id}`} className="text-sm font-medium text-text-primary hover:text-signal">
                      {user.name || user.email}
                      {user.id === session.user.id && <span className="ml-1.5 text-xs font-normal text-text-muted">({tu.you})</span>}
                    </Link>
                    {user.name && <p className="text-xs text-text-muted">{user.email}</p>}
                  </td>
                  <td className="px-5 py-4"><RoleBadge role={user.role} t={tu} /></td>
                  <td className="px-5 py-4"><UserStatusBadge status={user.status} t={tu} /></td>
                  <td className="px-5 py-4 text-right text-sm tabular-nums text-text-secondary">{user._count.orders}</td>
                  <td className="whitespace-nowrap px-5 py-4 text-sm text-text-secondary">{adminDate(user.createdAt, lang)}</td>
                  <td className="px-5 py-4 text-right">
                    <Link href={`/admin/users/${user.id}`} className="text-xs font-medium text-signal transition-colors hover:text-signal-light">
                      {t.common.view}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {users.length === 0 && <div className="p-8 text-center text-sm text-text-muted">{tu.empty}</div>}
      </div>
    </div>
  )
}

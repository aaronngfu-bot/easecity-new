export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { RoleBadge, UserStatusBadge } from './badges'

const th = 'px-5 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

const ROLES = ['MEMBER', 'ADMIN', 'SUPER_ADMIN']
const STATUSES = ['ACTIVE', 'SUSPENDED', 'DELETED']

export default async function AdminUsersPage({ searchParams }: { searchParams: { q?: string; role?: string; status?: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }
  const { lang, t } = getAdminT()
  const tu = t.users

  const q = (searchParams.q ?? '').trim().slice(0, 100)
  const role = ROLES.includes(searchParams.role ?? '') ? searchParams.role! : null
  const status = STATUSES.includes(searchParams.status ?? '') ? searchParams.status! : null

  const [all, users] = await Promise.all([
    prisma.user.findMany({ select: { role: true, status: true } }),
    prisma.user.findMany({
      where: {
        ...(role && { role }),
        ...(status && { status }),
        ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { email: { contains: q, mode: 'insensitive' as const } }] }),
      },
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
    }),
  ])
  const admins = all.filter((u) => isAdmin(u.role)).length
  const filtered = !!(q || role || status)

  const href = (next: { role?: string | null; status?: string | null }) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    const r = next.role !== undefined ? next.role : role
    const s = next.status !== undefined ? next.status : status
    if (r) p.set('role', r)
    if (s) p.set('status', s)
    const qs = p.toString()
    return `/admin/users${qs ? `?${qs}` : ''}`
  }
  const chip = (on: boolean) =>
    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs transition-colors ${
      on ? 'border-signal/50 bg-signal/10 text-text-primary' : 'border-border text-text-secondary hover:border-signal/30 hover:text-text-primary'
    }`
  const count = (n: number) => <span className="font-mono text-[11px] tabular-nums text-text-muted">{n}</span>

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.USERS</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{tu.title}</h1>
          <p className="mt-1 text-sm text-text-secondary">{tu.summary(all.length, admins)}</p>
        </div>
        <Link
          href="/admin/users/new"
          className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25"
        >
          {tu.newUser}
        </Link>
      </div>

      <div className="space-y-2">
        <form action="/admin/users" className="flex max-w-md gap-2" role="search">
          {role && <input type="hidden" name="role" value={role} />}
          {status && <input type="hidden" name="status" value={status} />}
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              name="q"
              defaultValue={q}
              placeholder={tu.search}
              aria-label={tu.search}
              className="w-full rounded-md border border-border bg-bg-void py-2 pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted/70 focus:border-signal/50 focus:outline-none focus:ring-1 focus:ring-signal/30"
            />
          </div>
          <button type="submit" className="whitespace-nowrap rounded-md border border-border px-3 py-2 text-sm text-text-secondary transition-colors hover:border-signal/40 hover:text-text-primary">
            {tu.searchBtn}
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href={href({ role: null })} className={chip(!role)}>{t.statusGuide.all} {count(all.length)}</Link>
          {ROLES.map((r) => (
            <Link key={r} href={href({ role: r })} className={chip(role === r)} title={tu.roleHints[r]}>
              {tu.roles[r]} {count(all.filter((u) => u.role === r).length)}
            </Link>
          ))}
          <span className="mx-1 h-4 w-px bg-border" aria-hidden />
          {STATUSES.filter((s) => s === status || all.some((u) => u.status === s)).map((s) => (
            <Link key={s} href={href({ status: status === s ? null : s })} className={chip(status === s)} title={tu.statusHints[s]}>
              {tu.statuses[s]} {count(all.filter((u) => u.status === s).length)}
            </Link>
          ))}
          {filtered && (
            <Link href="/admin/users" className="ml-1 text-xs text-text-muted transition-colors hover:text-signal">{tu.clearFilters}</Link>
          )}
        </div>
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
        {users.length === 0 && <div className="p-8 text-center text-sm text-text-muted">{filtered ? tu.noMatch : tu.empty}</div>}
      </div>
    </div>
  )
}

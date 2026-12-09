export const revalidate = 0

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { getAdminT } from '@/lib/admin-lang'
import { adminDateTime, type AdminStrings } from '@/lib/admin-i18n'

type Changes = { before?: Record<string, unknown>; after?: Record<string, unknown> } & Record<string, unknown>

function parse(raw: string | null): Changes | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as Changes
  } catch {
    return null
  }
}

/** Role / status codes read as words in either language. */
function word(v: unknown, t: AdminStrings): string {
  const s = String(v ?? '—')
  return t.users.roles[s] ?? t.users.statuses[s] ?? s
}

export default async function AdminLogsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }
  const { lang, t } = getAdminT()
  const tl = t.logs

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { user: { select: { name: true, email: true } } },
  })
  const userIds = logs.filter((l) => l.targetType === 'User').map((l) => l.targetId)
  const targets = new Map(
    (await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, email: true } })).map((u) => [u.id, u.name || u.email]),
  )

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.AUDIT</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{tl.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-text-secondary">{tl.subtitle}</p>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-text-muted">{tl.empty}</div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map((log) => {
              const changes = parse(log.changes)
              const diff =
                changes?.before && changes?.after
                  ? Object.keys(changes.after).filter((k) => changes.before![k] !== changes.after![k])
                  : []
              const title = typeof changes?.title === 'string' ? changes.title : null
              const label = targets.get(log.targetId)
              const target =
                log.action.startsWith('account.') ? null
                : log.targetType !== 'User' ? <span className="text-text-secondary">{title ?? log.targetId.slice(-6)}</span>
                : label ? (
                  <Link href={`/admin/users/${log.targetId}`} className="text-text-secondary hover:text-signal">{label}</Link>
                ) : (
                  <span className="text-text-secondary">{typeof changes?.email === 'string' ? changes.email : log.targetId.slice(-6)}</span>
                )
              return (
                <div key={log.id} className="flex items-start justify-between gap-4 px-5 py-4 transition-colors hover:bg-bg-void/60">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
                      <span className="font-medium text-text-primary">{log.user.name || log.user.email}</span>
                      <span className="text-text-muted">{tl.actions[log.action] ?? log.action}</span>
                      {log.targetType !== 'User' && <span className="text-xs text-text-muted">{tl.targets[log.targetType] ?? log.targetType}</span>}
                      {target}
                    </p>
                    {diff.length > 0 && (
                      <ul className="space-y-0.5 text-xs">
                        {diff.map((k) => (
                          <li key={k} className="text-text-muted">
                            {k === 'role' ? t.users.role : k === 'status' ? t.users.status : k === 'name' ? t.users.name : k === 'email' ? t.common.email : k}:{' '}
                            <span className="text-text-secondary line-through decoration-text-muted/60">{word(changes!.before![k], t)}</span>
                            {' → '}
                            <span className="text-text-primary">{word(changes!.after![k], t)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {log.ipAddress && <p className="font-mono text-[11px] text-text-muted">{tl.ip} {log.ipAddress}</p>}
                  </div>
                  <span className="shrink-0 whitespace-nowrap font-mono text-xs text-text-muted">{adminDateTime(log.createdAt, lang)}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

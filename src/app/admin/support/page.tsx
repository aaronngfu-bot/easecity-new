export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { getAdminT } from '@/lib/admin-lang'
import { adminDateTime } from '@/lib/admin-i18n'

/**
 * Admin live-support inbox: every waiting/active chat session. Clicking
 * through opens the shared SupportConsole (same component + API as the
 * emailed magic link) with a server-minted agent token — no email needed.
 */
const th = 'px-5 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

export default async function AdminSupportPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }
  const { lang, t } = getAdminT()
  const ts = t.support

  const sessions = await prisma.supportSession.findMany({
    where: { status: { in: ['waiting', 'active'] } },
    orderBy: { updatedAt: 'desc' },
    include: {
      messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { content: true, role: true } },
      _count: { select: { messages: true } },
    },
  })

  const badge = (status: string) =>
    status === 'waiting'
      ? 'bg-status-warning/10 text-status-warning border-status-warning/25'
      : 'bg-signal/10 text-signal border-signal/25'

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.SUPPORT</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{ts.title}</h1>
        <p className="mt-1 text-sm text-text-secondary">
          {ts.summary(sessions.filter((s) => s.status === 'waiting').length, sessions.length)}
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>{ts.col.visitor}</th>
                <th className={th}>{ts.col.status}</th>
                <th className={th}>{ts.col.language}</th>
                <th className={th}>{ts.col.lastMessage}</th>
                <th className={th}>{ts.col.updated}</th>
                <th className={`${th} text-right`}>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sessions.map((s) => (
                <tr key={s.id} className="transition-colors hover:bg-bg-void/60">
                  <td className="px-5 py-4">
                    <Link href={`/admin/support/${s.id}`} className="text-sm text-text-primary hover:text-signal">{s.name || ts.visitor}</Link>
                    <p className="text-xs text-text-muted">{s.email || s.pageUrl || '—'}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span title={ts.statusHints[s.status]} className={`whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${badge(s.status)}`}>
                      {ts.statuses[s.status] ?? s.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-xs text-text-secondary">{ts.langs[s.language] ?? s.language}</td>
                  <td className="max-w-[280px] truncate px-5 py-4 text-sm text-text-secondary">
                    {s.messages[0] ? `${s.messages[0].role === 'agent' ? '↩ ' : ''}${s.messages[0].content}` : '—'}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-sm text-text-secondary">{adminDateTime(s.updatedAt, lang)}</td>
                  <td className="px-5 py-4 text-right">
                    <Link href={`/admin/support/${s.id}`} className="whitespace-nowrap text-xs font-medium text-signal transition-colors hover:text-signal-light">
                      {ts.reply}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {sessions.length === 0 && <div className="p-8 text-center text-sm text-text-muted">{ts.empty}</div>}
      </div>
    </div>
  )
}

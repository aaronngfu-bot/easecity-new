export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { getAdminT } from '@/lib/admin-lang'
import { adminDateTime } from '@/lib/admin-i18n'
import { ContactActions } from './ContactActions'

const TONE: Record<string, string> = {
  new: 'bg-signal/10 text-signal border-signal/25',
  read: 'bg-status-warning/10 text-status-warning border-status-warning/25',
  replied: 'bg-status-success/15 text-status-success border-status-success/25',
}

export default async function AdminContactsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }
  const { lang, t } = getAdminT()
  const tc = t.contacts

  const submissions = await prisma.contactSubmission.findMany({
    orderBy: { createdAt: 'desc' },
  })
  const fresh = submissions.filter((s) => s.status === 'new').length

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.CONTACTS</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{tc.title}</h1>
        <p className="mt-1 text-sm text-text-secondary">{tc.summary(submissions.length, fresh)}</p>
      </div>

      <div className="space-y-4">
        {submissions.length === 0 ? (
          <div className="rounded-lg border border-border bg-bg-surface p-8 text-center text-sm text-text-muted">{tc.empty}</div>
        ) : (
          submissions.map((sub) => (
            <div key={sub.id} className={`space-y-3 rounded-lg border border-border bg-bg-surface p-5 ${sub.status === 'archived' ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-text-primary">{sub.name}</h3>
                    <span className={`whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${TONE[sub.status] ?? 'bg-bg-elevated text-text-muted border-border'}`}>
                      {tc.statuses[sub.status] ?? sub.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {sub.email}{sub.company ? ` · ${sub.company}` : ''}{sub.phone ? ` · ${sub.phone}` : ''}
                  </p>
                </div>
                <span className="shrink-0 whitespace-nowrap font-mono text-xs text-text-muted">{adminDateTime(sub.createdAt, lang)}</span>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-signal">{sub.subject}</p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{sub.message}</p>
              </div>
              <ContactActions id={sub.id} status={sub.status} email={sub.email} subject={sub.subject} />
            </div>
          ))
        )}
      </div>
    </div>
  )
}

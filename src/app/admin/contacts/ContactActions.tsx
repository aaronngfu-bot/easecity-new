'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Mail } from 'lucide-react'
import { setContactStatus, type ContactStatus } from '@/actions/contacts'
import { useAdminT } from '@/components/admin/useAdminT'

export function ContactActions({ id, status, email, subject }: { id: string; status: string; email: string; subject: string }) {
  const { t } = useAdminT()
  const tc = t.contacts
  const router = useRouter()
  const [pending, start] = useTransition()
  const set = (s: ContactStatus) =>
    start(async () => {
      await setContactStatus(id, s)
      router.refresh()
    })

  const btn = 'whitespace-nowrap text-xs text-text-muted transition-colors hover:text-signal disabled:opacity-40'
  const next: [ContactStatus, string][] = (
    status === 'new' ? [['read', tc.markRead], ['replied', tc.markReplied], ['archived', tc.archive]]
    : status === 'read' ? [['replied', tc.markReplied], ['archived', tc.archive], ['new', tc.markNew]]
    : status === 'replied' ? [['archived', tc.archive], ['new', tc.markNew]]
    : [['new', tc.markNew]]
  )

  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3">
      <a
        href={`mailto:${email}?subject=${encodeURIComponent(`Re: ${subject}`)}`}
        onClick={() => status === 'new' && set('read')}
        className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-signal transition-colors hover:text-signal-light"
      >
        <Mail size={13} aria-hidden />
        {tc.reply}
      </a>
      {next.map(([s, label]) => (
        <button key={s} type="button" disabled={pending} onClick={() => set(s)} className={btn}>
          {label}
        </button>
      ))}
    </div>
  )
}

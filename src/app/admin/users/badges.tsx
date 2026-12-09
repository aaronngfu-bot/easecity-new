import type { AdminStrings } from '@/lib/admin-i18n'

const pill = 'inline-block whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em]'

export function RoleBadge({ role, t }: { role: string; t: AdminStrings['users'] }) {
  const tone =
    role === 'SUPER_ADMIN' ? 'bg-accent-purple/15 text-accent-purple border-accent-purple/25'
    : role === 'ADMIN' ? 'bg-signal/10 text-signal border-signal/25'
    : 'bg-bg-elevated text-text-muted border-border'
  return <span className={`${pill} ${tone}`} title={t.roleHints[role]}>{t.roles[role] ?? role}</span>
}

export function UserStatusBadge({ status, t }: { status: string; t: AdminStrings['users'] }) {
  const tone = status === 'ACTIVE' ? 'bg-status-success/15 text-status-success border-status-success/25' : 'bg-status-danger/10 text-status-danger border-status-danger/25'
  return <span className={`${pill} ${tone}`} title={t.statusHints[status]}>{t.statuses[status] ?? status}</span>
}

import { adminT, type AdminLang } from '@/lib/admin-i18n'

/**
 * Status badges for quotes, invoices, orders and receipts, with what each
 * status means for staff (tooltip). Shared by list and detail pages.
 */
export type DocKind = 'quote' | 'invoice' | 'order' | 'receipt' | 'po' | 'poStage'
type Tone = 'muted' | 'info' | 'warn' | 'ok' | 'danger'

const TONE: Record<Tone, string> = {
  muted: 'bg-bg-elevated text-text-muted border-border',
  info: 'bg-signal/10 text-signal border-signal/25',
  warn: 'bg-status-warning/10 text-status-warning border-status-warning/25',
  ok: 'bg-status-success/15 text-status-success border-status-success/25',
  danger: 'bg-status-danger/10 text-status-danger border-status-danger/25',
}

const TONES: Record<DocKind, Record<string, Tone>> = {
  quote: { draft: 'muted', sent: 'info', confirmed: 'warn', converted: 'warn', paid: 'ok', cancelled: 'danger', expired: 'muted' },
  invoice: { draft: 'muted', sent: 'info', overdue: 'danger', paid: 'ok', void: 'muted' },
  order: { created: 'muted', pending_payment: 'warn', paid: 'ok', fulfilled: 'info', completed: 'ok', expired: 'muted', cancelled: 'danger', refunded: 'muted' },
  receipt: { issued: 'ok', void: 'muted' },
  po: { open: 'info', completed: 'ok', cancelled: 'muted' },
  poStage: { pending: 'muted', in_progress: 'info', delivered: 'warn', completed: 'ok' },
}

/** Quote status, with "expired" derived from the valid-until date. */
export function quoteDisplayStatus(status: string, validUntil: Date | null): string {
  if (['draft', 'sent'].includes(status) && validUntil && validUntil < new Date()) return 'expired'
  return status
}

export function invoiceDisplayStatus(status: string, dueDate: Date | null): string {
  if (status === 'sent' && dueDate && dueDate < new Date()) return 'overdue'
  return status
}

export function statusLabel(kind: DocKind, status: string, lang: AdminLang): [string, string] {
  return adminT(lang).status[kind]?.[status] ?? [status.replace(/_/g, ' '), '']
}

export function StatusBadge({ kind, status, lang, size = 'sm' }: { kind: DocKind; status: string; lang: AdminLang; size?: 'sm' | 'md' }) {
  const [label, hint] = statusLabel(kind, status, lang)
  const tone = TONES[kind][status] ?? 'muted'
  const sz = size === 'md' ? 'px-2 py-1 text-[11px]' : 'px-1.5 py-0.5 text-[10px]'
  return (
    <span title={hint} className={`inline-block whitespace-nowrap rounded-sm border font-mono uppercase tracking-[0.12em] ${sz} ${TONE[tone]}`}>
      {label}
    </span>
  )
}

export function statusHint(kind: DocKind, status: string, lang: AdminLang): string {
  return statusLabel(kind, status, lang)[1]
}

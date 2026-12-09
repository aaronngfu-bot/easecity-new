/**
 * Status badges for quotes and invoices, with what each status means for
 * staff (tooltip). Shared by list and detail pages.
 */
type Tone = 'muted' | 'info' | 'warn' | 'ok' | 'danger'

const TONE: Record<Tone, string> = {
  muted: 'bg-bg-elevated text-text-muted border-border',
  info: 'bg-signal/10 text-signal border-signal/25',
  warn: 'bg-status-warning/10 text-status-warning border-status-warning/25',
  ok: 'bg-status-success/15 text-status-success border-status-success/25',
  danger: 'bg-status-danger/10 text-status-danger border-status-danger/25',
}

const QUOTE: Record<string, { label: string; tone: Tone; hint: string }> = {
  draft: { label: 'Draft 草稿', tone: 'muted', hint: 'Not sent to the client yet' },
  sent: { label: 'Sent 已發送', tone: 'info', hint: 'Waiting for the client to accept' },
  confirmed: { label: 'Accepted 已接納', tone: 'warn', hint: 'Accepted — deliver the work, then invoice' },
  converted: { label: 'Invoiced 已開票', tone: 'warn', hint: 'An invoice has been raised from this quote' },
  paid: { label: 'Paid 已付款', tone: 'ok', hint: 'Payment received and receipt issued' },
  cancelled: { label: 'Cancelled 已取消', tone: 'danger', hint: 'Cancelled — no further action' },
  expired: { label: 'Expired 已過期', tone: 'muted', hint: 'Past its valid-until date without acceptance' },
}

const INVOICE: Record<string, { label: string; tone: Tone; hint: string }> = {
  draft: { label: 'Draft 草稿', tone: 'muted', hint: 'Not sent to the client yet' },
  sent: { label: 'Sent 已發送', tone: 'info', hint: 'Waiting for payment' },
  overdue: { label: 'Overdue 逾期', tone: 'danger', hint: 'Past its due date and unpaid' },
  paid: { label: 'Paid 已付款', tone: 'ok', hint: 'Paid — receipt issued' },
  void: { label: 'Void 作廢', tone: 'muted', hint: 'Voided — not payable' },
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

export function StatusBadge({ kind, status, size = 'sm' }: { kind: 'quote' | 'invoice'; status: string; size?: 'sm' | 'md' }) {
  const meta = (kind === 'quote' ? QUOTE : INVOICE)[status] ?? { label: status, tone: 'muted' as Tone, hint: '' }
  const sz = size === 'md' ? 'px-2 py-1 text-[11px]' : 'px-1.5 py-0.5 text-[10px]'
  return (
    <span title={meta.hint} className={`inline-block whitespace-nowrap rounded-sm border font-mono uppercase tracking-[0.12em] ${sz} ${TONE[meta.tone]}`}>
      {meta.label}
    </span>
  )
}

export function statusHint(kind: 'quote' | 'invoice', status: string): string {
  return (kind === 'quote' ? QUOTE : INVOICE)[status]?.hint ?? ''
}

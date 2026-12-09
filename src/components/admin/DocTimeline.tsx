/**
 * Activity log for a document (server component). Events come from
 * DocEvent; documents created before the log existed get their key moments
 * (created, accepted, signed) reconstructed from their own timestamps.
 */
export interface TimelineEvent {
  id: string
  action: string
  actorName: string | null
  detail: string | null
  createdAt: Date
  reconstructed?: boolean
}

const ACTION_LABEL: Record<string, string> = {
  created: 'Created 建立',
  updated: 'Edited 修改',
  issuer_updated: 'Signatory updated 簽發人更新',
  sent: 'Sent to client 已發送',
  link_reset: 'Client link reset 重設連結',
  po_recorded: 'Accepted by PO 以採購單接單',
  confirmed: 'Accepted online 網上接納',
  signed_pdf: 'Signed PDF returned 收到已簽 PDF',
  invoiced: 'Invoice raised 已開發票',
  paid: 'Paid 已付款',
  cancelled: 'Cancelled 已取消',
  voided: 'Voided 已作廢',
}

const DOT: Record<string, string> = {
  created: 'bg-text-muted',
  sent: 'bg-signal',
  po_recorded: 'bg-status-warning',
  confirmed: 'bg-status-warning',
  signed_pdf: 'bg-status-warning',
  invoiced: 'bg-signal',
  paid: 'bg-status-success',
  cancelled: 'bg-status-danger',
  link_reset: 'bg-status-warning',
}

const fmt = (d: Date) =>
  d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Hong_Kong' })

export function DocTimeline({ events }: { events: TimelineEvent[] }) {
  const sorted = [...events].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  return (
    <div>
      <p className="text-sm font-medium text-text-primary">Activity 活動紀錄</p>
      <p className="mt-0.5 text-xs text-text-muted">Who did what, and when (Hong Kong time).</p>
      {sorted.length === 0 ? (
        <p className="mt-4 text-sm text-text-muted">No activity yet.</p>
      ) : (
        <ol className="mt-4 space-y-4 border-l border-border pl-4">
          {sorted.map((e) => (
            <li key={e.id} className="relative">
              <span className={`absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ${DOT[e.action] ?? 'bg-border'}`} aria-hidden />
              <p className="text-sm text-text-primary">{ACTION_LABEL[e.action] ?? e.action}</p>
              <p className="text-xs text-text-muted">
                {fmt(e.createdAt)}
                {e.actorName && <> · {e.actorName}</>}
                {e.reconstructed && <> · <span title="Recorded before the activity log existed">from record</span></>}
              </p>
              {e.detail && <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{e.detail}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** Adds reconstructed entries for moments the log did not capture. */
export function withReconstructed(
  events: TimelineEvent[],
  moments: { action: string; at: Date | null; detail?: string | null; actorName?: string | null }[],
): TimelineEvent[] {
  const have = new Set(events.map((e) => e.action))
  const extra = moments
    .filter((m) => m.at && !have.has(m.action))
    .map((m, i) => ({ id: `r-${i}`, action: m.action, actorName: m.actorName ?? null, detail: m.detail ?? null, createdAt: m.at as Date, reconstructed: true }))
  return [...events, ...extra]
}

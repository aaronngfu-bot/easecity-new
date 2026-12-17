import { adminDateTime, adminT, type AdminLang } from '@/lib/admin-i18n'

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

const DOT: Record<string, string> = {
  created: 'bg-text-muted',
  sent: 'bg-signal',
  emailed: 'bg-signal',
  po_recorded: 'bg-status-warning',
  confirmed: 'bg-status-warning',
  signed_pdf: 'bg-status-warning',
  invoiced: 'bg-signal',
  paid: 'bg-status-success',
  cancelled: 'bg-status-danger',
  voided: 'bg-status-danger',
  link_reset: 'bg-status-warning',
  marked_sent: 'bg-signal',
  accepted: 'bg-status-warning',
  acceptance_undone: 'bg-status-danger',
  reopened: 'bg-signal',
  restored: 'bg-signal',
  stage_delivered: 'bg-signal',
  stage_completed: 'bg-status-success',
  po_completed: 'bg-status-success',
  po_cancelled: 'bg-status-danger',
}

/** "@via.email Ms Chan · note" → translated token, then the free text. */
function detailText(detail: string, tokens: Record<string, string>): string {
  const m = /^@([a-z_.]+)(?:\s+([\s\S]*))?$/.exec(detail)
  if (!m) return detail
  return [tokens[m[1]] ?? m[1], m[2]].filter(Boolean).join(' · ')
}

export function DocTimeline({ events, lang }: { events: TimelineEvent[]; lang: AdminLang }) {
  const t = adminT(lang).timeline
  const sorted = [...events].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  return (
    <div>
      <p className="text-sm font-medium text-text-primary">{t.title}</p>
      <p className="mt-0.5 text-xs text-text-muted">{t.subtitle}</p>
      {sorted.length === 0 ? (
        <p className="mt-4 text-sm text-text-muted">{t.empty}</p>
      ) : (
        <ol className="mt-4 space-y-4 border-l border-border pl-4">
          {sorted.map((e) => (
            <li key={e.id} className="relative">
              <span className={`absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ${DOT[e.action] ?? 'bg-border'}`} aria-hidden />
              <p className="text-sm text-text-primary">{t.actions[e.action] ?? e.action}</p>
              <p className="text-xs text-text-muted">
                {adminDateTime(e.createdAt, lang)}
                {e.actorName && <> · {e.actorName}</>}
                {e.reconstructed && <> · <span title={t.fromRecordHint}>{t.fromRecord}</span></>}
              </p>
              {e.detail && <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{detailText(e.detail, t.tokens)}</p>}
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

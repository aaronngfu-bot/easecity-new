import Link from 'next/link'
import { HelpCircle } from 'lucide-react'
import { adminT, type AdminLang } from '@/lib/admin-i18n'
import { StatusBadge, statusLabel, type DocKind } from '@/components/admin/DocStatus'

/** Display order: the normal flow first, dead ends last. */
export const STATUS_ORDER: Record<DocKind, string[]> = {
  quote: ['draft', 'sent', 'confirmed', 'converted', 'paid', 'expired', 'cancelled'],
  invoice: ['draft', 'sent', 'overdue', 'paid', 'void'],
  order: ['created', 'pending_payment', 'paid', 'fulfilled', 'completed', 'expired', 'cancelled', 'refunded'],
  receipt: ['issued', 'void'],
  po: ['open', 'completed', 'cancelled'],
  poStage: ['pending', 'in_progress', 'delivered', 'completed'],
}

/** Accepts only a known status for the kind; anything else means "all". */
export function pickStatus(kind: DocKind, raw: string | string[] | undefined): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw
  return v && STATUS_ORDER[kind].includes(v) ? v : null
}

export function countBy(statuses: string[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const s of statuses) out[s] = (out[s] ?? 0) + 1
  return out
}

/**
 * Status chips with counts (links, so the filter survives refresh and can be
 * shared) and a legend explaining every status in the list's flow.
 */
export function StatusFilter({
  kind,
  lang,
  counts,
  active,
  basePath,
  keep,
}: {
  kind: DocKind
  lang: AdminLang
  counts: Record<string, number>
  active: string | null
  basePath: string
  /** Other query parameters to keep on the chip links (e.g. a search). */
  keep?: Record<string, string>
}) {
  const t = adminT(lang).statusGuide
  const href = (status: string | null) => {
    const p = new URLSearchParams(Object.entries(keep ?? {}).filter(([, v]) => v))
    if (status) p.set('status', status)
    const qs = p.toString()
    return qs ? `${basePath}?${qs}` : basePath
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const shown = STATUS_ORDER[kind].filter((s) => counts[s] || s === active)
  const chip = (on: boolean) =>
    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs transition-colors ${
      on ? 'border-signal/50 bg-signal/10 text-text-primary' : 'border-border text-text-secondary hover:border-signal/30 hover:text-text-primary'
    }`
  const count = (n: number) => <span className="font-mono text-[11px] tabular-nums text-text-muted">{n}</span>

  return (
    <div className="space-y-2">
      <nav aria-label={t.filter} className="flex flex-wrap items-center gap-1.5">
        <Link href={href(null)} className={chip(!active)} aria-current={!active ? 'page' : undefined}>
          {t.all} {count(total)}
        </Link>
        {shown.map((s) => (
          <Link key={s} href={href(s)} className={chip(active === s)} aria-current={active === s ? 'page' : undefined} title={statusLabel(kind, s, lang)[1]}>
            {statusLabel(kind, s, lang)[0]} {count(counts[s] ?? 0)}
          </Link>
        ))}
      </nav>
      <details className="group rounded-lg border border-border bg-bg-surface/60 text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs text-text-muted transition-colors hover:text-text-primary [&::-webkit-details-marker]:hidden">
          <HelpCircle size={13} aria-hidden />
          {t.guide}
        </summary>
        <div className="space-y-3 border-t border-border px-3 py-3">
          <p className="max-w-3xl text-xs leading-relaxed text-text-secondary">{t.flow[kind]}</p>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {STATUS_ORDER[kind].map((s) => (
              <div key={s} className="flex items-start gap-2.5">
                <dt className="w-24 shrink-0"><StatusBadge kind={kind} status={s} lang={lang} /></dt>
                <dd className="text-xs leading-relaxed text-text-secondary">{statusLabel(kind, s, lang)[1]}</dd>
              </div>
            ))}
          </dl>
        </div>
      </details>
    </div>
  )
}

export const revalidate = 0

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { Paperclip, Search } from 'lucide-react'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { formatMoney } from '@/lib/line-items'
import { StatusBadge } from '@/components/admin/DocStatus'
import { StatusFilter, countBy, pickStatus } from '@/components/admin/StatusFilter'

const th = 'px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted'

/** Every client purchase order, searchable by PO number, client or quotation. */
export default async function AdminPurchaseOrdersPage({ searchParams }: { searchParams: { q?: string; status?: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { lang, t } = getAdminT()
  const tp = t.po

  const q = (searchParams.q ?? '').trim().slice(0, 100)
  const filter = pickStatus('po', searchParams.status)
  const contains = { contains: q, mode: 'insensitive' as const }
  const where = q ? { OR: [{ number: contains }, { quote: { number: contains } }, { quote: { clientName: contains } }] } : {}

  const [statuses, pos] = await Promise.all([
    prisma.purchaseOrder.findMany({ where, select: { status: true } }),
    prisma.purchaseOrder.findMany({
      where: { ...where, ...(filter && { status: filter }) },
      orderBy: { updatedAt: 'desc' },
      include: {
        quote: { select: { id: true, number: true, clientName: true } },
        stages: { select: { status: true, dueDate: true, title: true }, orderBy: { position: 'asc' } },
        _count: { select: { attachments: true } },
      },
    }),
  ])
  const counts = countBy(statuses.map((s) => s.status))
  const now = Date.now()

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.PURCHASE_ORDERS</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{tp.listTitle}</h1>
        <p className="mt-1 text-sm text-text-secondary">{tp.listSummary(statuses.length, counts.open ?? 0, counts.completed ?? 0)}</p>
      </div>

      <form action="/admin/purchase-orders" className="flex max-w-lg gap-2" role="search">
        {filter && <input type="hidden" name="status" value={filter} />}
        <div className="relative flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder={tp.search}
            aria-label={tp.search}
            className="w-full rounded-md border border-border bg-bg-void py-2 pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted/70 focus:border-signal/50 focus:outline-none focus:ring-1 focus:ring-signal/30"
          />
        </div>
        <button type="submit" className="whitespace-nowrap rounded-md border border-border px-3 py-2 text-sm text-text-secondary transition-colors hover:border-signal/40 hover:text-text-primary">
          {tp.searchBtn}
        </button>
        {q && <Link href={`/admin/purchase-orders${filter ? `?status=${filter}` : ''}`} className="self-center text-xs text-text-muted hover:text-signal">{tp.clearFilters}</Link>}
      </form>

      <StatusFilter kind="po" lang={lang} counts={counts} active={filter} basePath="/admin/purchase-orders" keep={{ q }} />

      <div className="overflow-hidden rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px]">
            <thead>
              <tr className="border-b border-border bg-bg-void/80">
                <th className={th}>{tp.col.po}</th>
                <th className={th}>{tp.col.client}</th>
                <th className={th}>{tp.col.quote}</th>
                <th className={`${th} text-right`}>{tp.col.amount}</th>
                <th className={th}>{tp.col.progress}</th>
                <th className={th}>{tp.col.next}</th>
                <th className={th}>{t.common.status}</th>
                <th className={th}>{tp.col.updated}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pos.map((po) => {
                const done = po.stages.filter((s) => s.status === 'completed').length
                const next = po.status === 'open'
                  ? po.stages.filter((s) => s.status !== 'completed' && s.dueDate).sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())[0]
                  : undefined
                return (
                  <tr key={po.id} className="transition-colors hover:bg-bg-void/60">
                    <td className="whitespace-nowrap px-4 py-4">
                      <Link href={`/admin/purchase-orders/${po.id}`} className="font-mono text-sm text-text-primary hover:text-signal">{po.number}</Link>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-text-muted"><Paperclip size={11} aria-hidden /> {tp.files(po._count.attachments)}</p>
                    </td>
                    <td className="px-4 py-4 text-sm text-text-primary">{po.quote.clientName}</td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <Link href={`/admin/quotes/${po.quote.id}`} className="font-mono text-xs text-text-secondary hover:text-signal">{po.quote.number}</Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right text-sm tabular-nums text-text-primary">
                      {po.amount != null ? `${po.currency.toUpperCase()} ${formatMoney(po.amount)}` : <span className="text-text-muted">—</span>}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-24 overflow-hidden rounded-full bg-bg-elevated" aria-hidden>
                          <span className="block h-full rounded-full bg-status-success" style={{ width: `${po.stages.length ? (done / po.stages.length) * 100 : 0}%` }} />
                        </span>
                        <span className="whitespace-nowrap text-xs text-text-secondary">{tp.progress(done, po.stages.length)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs">
                      {next ? (
                        <>
                          <span className={next.dueDate!.getTime() < now ? 'text-status-danger' : 'text-text-secondary'}>{adminDate(next.dueDate!, lang)}</span>
                          <p className="max-w-[200px] truncate text-text-muted">{next.title}</p>
                        </>
                      ) : <span className="text-text-muted">—</span>}
                    </td>
                    <td className="px-4 py-4"><StatusBadge kind="po" status={po.status} lang={lang} /></td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm text-text-secondary">{adminDate(po.updatedAt, lang)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {pos.length === 0 && <div className="p-8 text-center text-sm text-text-muted">{q || filter ? tp.noMatch : tp.empty}</div>}
      </div>
    </div>
  )
}

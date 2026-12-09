'use client'

import { inputCls, labelCls } from '@/components/admin/form-styles'
import { useAdminT } from '@/components/admin/useAdminT'

/** Editable line-item row; money in major units (converted to cents on save). */
export interface ItemRow {
  description: string
  qty: string
  price: string
}

export const emptyItem = (): ItemRow => ({ description: '', qty: '1', price: '' })

export function toItemRows(items: { description: string; qty: number; unitPrice: number }[]): ItemRow[] {
  return items.length
    ? items.map((it) => ({ description: it.description, qty: String(it.qty), price: (it.unitPrice / 100).toString() }))
    : [emptyItem()]
}

export function fromItemRows(rows: ItemRow[]) {
  return rows.map((it) => ({
    description: it.description,
    qty: parseInt(it.qty, 10) || 0,
    unitPrice: Math.round((parseFloat(it.price) || 0) * 100),
  }))
}

export function LineItemsEditor({
  items,
  onChange,
  currency,
  locked = false,
  extraActions,
}: {
  items: ItemRow[]
  onChange: (items: ItemRow[]) => void
  currency: string
  locked?: boolean
  extraActions?: React.ReactNode
}) {
  const { t } = useAdminT()
  const ti = t.items
  const setItem = (i: number, patch: Partial<ItemRow>) =>
    onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)))
  const total = items.reduce((sum, it) => sum + (parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0), 0)

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={labelCls}>
          {ti.label} <span className="normal-case tracking-normal">· {ti.hint}</span>
        </span>
        {!locked && (
          <div className="flex items-center gap-4">
            {extraActions}
            <button type="button" onClick={() => onChange([...items, emptyItem()])} className="text-xs text-signal hover:underline">
              {ti.add}
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-[1fr_80px_120px_32px] gap-2 px-0.5">
        <span className={labelCls}>{ti.description}</span>
        <span className={labelCls}>{ti.qty}</span>
        <span className={labelCls}>{ti.unitPrice}</span>
        <span />
      </div>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-[1fr_80px_120px_32px] items-start gap-2">
            <textarea
              value={it.description}
              onChange={(e) => setItem(i, { description: e.target.value })}
              disabled={locked}
              rows={Math.min(6, Math.max(2, it.description.split('\n').length))}
              className={`${inputCls} resize-y leading-relaxed`}
              placeholder={i === 0 ? ti.placeholderFirst : ti.placeholder}
            />
            <input value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} disabled={locked} type="number" min="1" className={inputCls} aria-label={ti.qty} />
            <input value={it.price} onChange={(e) => setItem(i, { price: e.target.value })} disabled={locked} type="number" step="0.01" min="0" className={inputCls} placeholder="0.00" aria-label={ti.unitPrice} />
            <button
              type="button"
              onClick={() => onChange(items.length > 1 ? items.filter((_, idx) => idx !== i) : items)}
              disabled={locked || items.length <= 1}
              className="h-9 rounded-lg border border-transparent text-text-muted transition-colors hover:text-status-danger disabled:opacity-30"
              aria-label={ti.remove}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <p className="text-right font-mono text-sm text-signal">
        {t.common.total} {total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency.toUpperCase()}
      </p>
    </div>
  )
}

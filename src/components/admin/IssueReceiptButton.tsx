'use client'

import { useEffect, useState, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Receipt } from 'lucide-react'
import { issueManualReceipt } from '@/actions/receipts'
import { useAdminT } from '@/components/admin/useAdminT'

/**
 * "Issue receipt" flow for admin: pick the order/quote context implicitly
 * from the row this component lives in, choose how the money arrived
 * (FPS / AlipayHK / WeChat Pay / bank / cash / cheque), then issue.
 * The chosen method is stored in receipt.meta and printed on the PDF.
 */
const METHODS = ['bank', 'fps', 'alipayhk', 'wechatpay', 'cash', 'cheque'] as const

export function IssueReceiptButton({ orderId, quoteId, invoiceId, variant = 'row' }: {
  orderId?: string
  quoteId?: string
  invoiceId?: string
  variant?: 'bar' | 'row'
}) {
  const router = useRouter()
  const { t } = useAdminT()
  const ti = t.issueReceipt
  const [open, setOpen] = useState(false)
  const [method, setMethod] = useState<string>('bank')
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)

  const submit = () =>
    startTransition(async () => {
      try {
        const res = await issueManualReceipt({ orderId, quoteId, invoiceId, paymentMethod: method as 'bank' })
        setMessage(ti.issued(res.number))
        setOpen(false)
        router.refresh()
      } catch (e) {
        setMessage(e instanceof Error ? e.message : t.common.failed)
      }
      setTimeout(() => setMessage(null), 5000)
    })

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const button = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={
        variant === 'bar'
          ? 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-status-success/40 bg-status-success/10 px-3 py-2 text-sm font-medium text-status-success transition-[background-color,transform] duration-150 hover:bg-status-success/20 active:scale-[0.97]'
          : 'inline-flex items-center gap-1 whitespace-nowrap text-xs text-status-success transition-colors hover:text-status-success/80'
      }
    >
      <Receipt size={variant === 'bar' ? 15 : 14} aria-hidden />
      {message || (variant === 'bar' ? t.receipt.issueReceipt : ti.button)}
    </button>
  )
  if (!open) return button

  return <>{button}{createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center whitespace-normal bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="issue-receipt-title" onClick={() => setOpen(false)}>
      <div className="w-full max-w-sm rounded-xl border border-border bg-bg-surface p-5 text-left" onClick={(e) => e.stopPropagation()}>
        <p id="issue-receipt-title" className="mb-4 font-display text-lg font-semibold text-text-primary">{ti.title}</p>
        <label htmlFor="issue-receipt-method" className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
          {ti.method}
        </label>
        <select
          id="issue-receipt-method"
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="mb-4 w-full rounded-lg border border-border bg-bg-void px-3 py-2 text-sm text-text-primary focus:border-signal/50 focus:outline-none"
        >
          {METHODS.map((m) => <option key={m} value={m}>{t.methods[m]}</option>)}
        </select>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={submit}
            className="flex-1 rounded-lg bg-signal px-4 py-2 text-sm font-semibold text-bg-base disabled:opacity-40"
          >
            {pending ? t.receipt.issuing : ti.issue}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm text-text-secondary hover:text-text-primary"
          >
            {t.common.back}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )}</>
}

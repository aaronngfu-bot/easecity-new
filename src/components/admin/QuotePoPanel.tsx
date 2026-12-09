'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { recordQuotePo } from '@/actions/quotes'
import { inputCls, labelCls, primaryBtn } from '@/components/admin/form-styles'

/**
 * Acceptance by purchase order (T&C clause 2). A PO that states our
 * quotation number and matches scope, price and payment terms is the
 * client's acceptance — no signed quotation needed. Anything that differs
 * (e.g. 60-day terms against our 30) must be agreed in writing first.
 */
export function QuotePoPanel({ quoteId, quoteNumber, poNumber, status }: {
  quoteId: string
  quoteNumber: string
  poNumber: string | null
  status: string
}) {
  const router = useRouter()
  const [value, setValue] = useState(poNumber ?? '')
  const [checks, setChecks] = useState({ number: false, scope: false, terms: false })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const allChecked = checks.number && checks.scope && checks.terms
  const closed = ['cancelled', 'paid'].includes(status)

  const save = () =>
    startTransition(async () => {
      setMsg(null)
      try {
        await recordQuotePo(quoteId, { poNumber: value, matches: allChecked })
        setMsg({ ok: true, text: 'PO recorded — quote marked accepted; the PO number will print on its invoices. 已記錄' })
        router.refresh()
      } catch (e) {
        setMsg({ ok: false, text: e instanceof Error ? e.message : 'Failed' })
      }
    })

  const box = (key: keyof typeof checks, text: string) => (
    <label className="flex items-start gap-2 text-xs leading-relaxed text-text-secondary">
      <input
        type="checkbox"
        checked={checks[key]}
        onChange={(e) => setChecks((c) => ({ ...c, [key]: e.target.checked }))}
        disabled={closed}
        className="mt-0.5 accent-[var(--signal)]"
      />
      {text}
    </label>
  )

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-text-primary">Accepted by purchase order 以採購單接單</p>
        <p className="mt-1 text-xs leading-relaxed text-text-muted">
          A matching PO counts as acceptance without a signed quote (clause 2). If anything differs — for example the PO says 60 days and the quote 30 — do not record it here: agree the difference in writing first, then update the quote.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,240px)_1fr]">
        <label className="space-y-1.5">
          <span className={labelCls}>Client PO No. 客戶採購單編號</span>
          <input value={value} onChange={(e) => setValue(e.target.value)} disabled={closed} className={inputCls} placeholder="PO-2026-00123" />
        </label>
        <div className="space-y-1.5 pt-1">
          {box('number', `The PO states our quotation number ${quoteNumber}. 採購單註明本報價單編號。`)}
          {box('scope', 'Scope and amount match this quotation. 工作範圍及金額相符。')}
          {box('terms', 'Payment terms match this quotation. 付款條件相符。')}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending || closed || !value.trim() || !allChecked} className={primaryBtn}>
          {pending ? 'Saving…' : poNumber ? 'Update PO' : 'Record PO & mark accepted'}
        </button>
        {poNumber && <span className="text-xs text-text-muted">Recorded: <span className="font-mono text-text-primary">{poNumber}</span></span>}
      </div>
      {msg && <p className={`text-sm ${msg.ok ? 'text-status-success' : 'text-status-danger'}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
    </div>
  )
}

'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createReceipt, type ReceiptMethod } from '@/actions/receipts'
import { LineItemsEditor, emptyItem, fromItemRows, type ItemRow } from '@/components/admin/LineItemsEditor'
import { inputCls, labelCls, primaryBtn } from '@/components/admin/form-styles'

const METHODS: { v: ReceiptMethod; label: string }[] = [
  { v: 'bank', label: 'Bank transfer 銀行轉帳' },
  { v: 'fps', label: 'FPS 轉數快' },
  { v: 'alipayhk', label: 'AlipayHK 支付寶香港' },
  { v: 'wechatpay', label: 'WeChat Pay 微信支付' },
  { v: 'cash', label: 'Cash 現金' },
  { v: 'cheque', label: 'Cheque 支票' },
]

/** Standalone receipt — money received without a quote or invoice here. */
export function ReceiptForm() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [currency, setCurrency] = useState('hkd')
  const [method, setMethod] = useState<ReceiptMethod>('bank')
  const [issuedAt, setIssuedAt] = useState(new Date().toISOString().slice(0, 10))
  const [items, setItems] = useState<ItemRow[]>([emptyItem()])

  const submit = () =>
    startTransition(async () => {
      setError(null)
      try {
        const res = await createReceipt({ clientName, clientEmail, currency, paymentMethod: method, issuedAt, items: fromItemRows(items) })
        router.push(`/admin/receipts/${res.id}`)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Save failed')
      }
    })

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelCls}>Received from *</span>
          <input value={clientName} onChange={(e) => setClientName(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>Client email</span>
          <input value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} type="email" className={inputCls} />
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>Payment method 付款方式</span>
          <select value={method} onChange={(e) => setMethod(e.target.value as ReceiptMethod)} className={inputCls}>
            {METHODS.map((m) => <option key={m.v} value={m.v}>{m.label}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className={labelCls}>Date received</span>
            <input value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} type="date" className={inputCls} />
          </label>
          <label className="space-y-1.5">
            <span className={labelCls}>Currency</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputCls}>
              <option value="hkd">HKD</option>
              <option value="usd">USD</option>
              <option value="cny">CNY</option>
            </select>
          </label>
        </div>
      </div>
      <LineItemsEditor items={items} onChange={setItems} currency={currency} />
      {error && <p className="text-sm text-status-danger" role="alert">{error}</p>}
      <div className="flex items-center gap-3">
        <button type="button" onClick={submit} disabled={pending} className={primaryBtn}>{pending ? 'Issuing…' : 'Issue receipt'}</button>
        <button type="button" onClick={() => router.back()} className="text-sm text-text-muted hover:text-text-primary">Back</button>
      </div>
    </div>
  )
}

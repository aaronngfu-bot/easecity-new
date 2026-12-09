'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createOrder } from '@/actions/orders'
import { ORDER_STATUSES, type OrderStatus } from '@/lib/order-status'
import { LineItemsEditor, emptyItem, fromItemRows, type ItemRow } from '@/components/admin/LineItemsEditor'
import { inputCls, labelCls, primaryBtn } from '@/components/admin/form-styles'

/** Records an order by hand (phone / WhatsApp / walk-in jobs). */
export function OrderForm() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [currency, setCurrency] = useState('hkd')
  const [status, setStatus] = useState<OrderStatus>('created')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<ItemRow[]>([emptyItem()])

  const submit = () =>
    startTransition(async () => {
      setError(null)
      try {
        const res = await createOrder({ clientName, clientEmail, currency, status, notes, items: fromItemRows(items) })
        router.push(`/admin/orders/${res.id}`)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Save failed')
      }
    })

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelCls}>Client name *</span>
          <input value={clientName} onChange={(e) => setClientName(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>Client email</span>
          <input value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} type="email" className={inputCls} />
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)} className={inputCls}>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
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
      <LineItemsEditor items={items} onChange={setItems} currency={currency} />
      <label className="block space-y-1.5">
        <span className={labelCls}>Internal notes</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={`${inputCls} resize-none`} />
      </label>
      {error && <p className="text-sm text-status-danger" role="alert">{error}</p>}
      <div className="flex items-center gap-3">
        <button type="button" onClick={submit} disabled={pending} className={primaryBtn}>{pending ? 'Saving…' : 'Create order'}</button>
        <button type="button" onClick={() => router.back()} className="text-sm text-text-muted hover:text-text-primary">Back</button>
      </div>
    </div>
  )
}

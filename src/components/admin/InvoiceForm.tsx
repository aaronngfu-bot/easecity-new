'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createInvoice, updateInvoice } from '@/actions/invoices'
import { LineItemsEditor, fromItemRows, toItemRows, type ItemRow } from '@/components/admin/LineItemsEditor'
import { inputCls, labelCls, primaryBtn } from '@/components/admin/form-styles'
import { useAdminT } from '@/components/admin/useAdminT'

const isoDay = (d: Date) => d.toISOString().slice(0, 10)

/** Create/edit form for invoices. Create opens the new invoice's page. */
export function InvoiceForm({
  invoice,
}: {
  invoice?: {
    id: string
    clientName: string
    clientEmail: string | null
    clientAddress: string | null
    language: string
    currency: string
    items: { description: string; qty: number; unitPrice: number }[]
    notes: string | null
    issuedAt: string
    dueDate: string | null
    poNumber: string | null
    paymentMode: string
    status: string
  }
}) {
  const router = useRouter()
  const { t } = useAdminT()
  const tf = t.invoiceForm
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const [clientName, setClientName] = useState(invoice?.clientName ?? '')
  const [clientEmail, setClientEmail] = useState(invoice?.clientEmail ?? '')
  const [clientAddress, setClientAddress] = useState(invoice?.clientAddress ?? '')
  const [language, setLanguage] = useState(invoice?.language ?? 'en')
  const [currency, setCurrency] = useState(invoice?.currency ?? 'hkd')
  const [issuedAt, setIssuedAt] = useState(invoice ? invoice.issuedAt.slice(0, 10) : isoDay(new Date()))
  const [dueDate, setDueDate] = useState(
    invoice ? (invoice.dueDate?.slice(0, 10) ?? '') : isoDay(new Date(Date.now() + 14 * 864e5)),
  )
  const [poNumber, setPoNumber] = useState(invoice?.poNumber ?? '')
  const [paymentMode, setPaymentMode] = useState(invoice?.paymentMode ?? 'none')
  const [notes, setNotes] = useState(invoice?.notes ?? '')
  const [items, setItems] = useState<ItemRow[]>(toItemRows(invoice?.items ?? []))

  const locked = invoice?.status === 'paid'

  const submit = () =>
    startTransition(async () => {
      setError(null)
      try {
        const payload = {
          clientName, clientEmail, clientAddress,
          language: language as 'en' | 'zh' | 'zh-CN',
          currency, notes,
          issuedAt: issuedAt || undefined,
          dueDate: dueDate || undefined,
          poNumber,
          paymentMode: paymentMode as 'none' | 'stripe',
          items: fromItemRows(items),
        }
        if (invoice) {
          await updateInvoice(invoice.id, payload)
          setSaved(true)
          setTimeout(() => setSaved(false), 3000)
          router.refresh()
        } else {
          const res = await createInvoice(payload)
          router.push(`/admin/invoices/${res.id}`)
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : t.common.failed)
      }
    })

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelCls}>{tf.billTo} *</span>
          <input value={clientName} onChange={(e) => setClientName(e.target.value)} disabled={locked} className={inputCls} placeholder="Acme Ltd" />
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>{t.common.clientEmail}</span>
          <input value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} disabled={locked} type="email" className={inputCls} placeholder="accounts@client.com" />
        </label>
        <label className="space-y-1.5 sm:col-span-2">
          <span className={labelCls}>{tf.billingAddress}</span>
          <textarea value={clientAddress} onChange={(e) => setClientAddress(e.target.value)} disabled={locked} rows={2} className={`${inputCls} resize-none`} />
        </label>
        <label className="space-y-1.5 sm:col-span-2">
          <span className={labelCls}>{tf.poNumber} <span className="normal-case tracking-normal">· {tf.poHint}</span></span>
          <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} disabled={locked} className={inputCls} placeholder="PO-2026-00123" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className={labelCls}>{tf.issueDate}</span>
            <input value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} disabled={locked} type="date" className={inputCls} />
          </label>
          <label className="space-y-1.5">
            <span className={labelCls}>{tf.dueDate}</span>
            <input value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={locked} type="date" className={inputCls} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className={labelCls}>{t.common.languageDoc}</span>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} disabled={locked} className={inputCls}>
              <option value="en">EN</option>
              <option value="zh">繁中</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className={labelCls}>{t.common.currency}</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={locked} className={inputCls}>
              <option value="hkd">HKD</option>
              <option value="usd">USD</option>
              <option value="cny">CNY</option>
            </select>
          </label>
        </div>
      </div>

      <LineItemsEditor items={items} onChange={setItems} currency={currency} locked={locked} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelCls}>{tf.payment}</span>
          <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} disabled={locked} className={inputCls}>
            <option value="none">{tf.paymentOffline}</option>
            <option value="stripe">{tf.paymentStripe}</option>
          </select>
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>{t.common.notes}</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} disabled={locked} rows={2} className={`${inputCls} resize-none`} placeholder={tf.notesPlaceholder} />
        </label>
      </div>

      {error && <p className="text-sm text-status-danger" role="alert">{error}</p>}
      {saved && <p className="text-sm text-status-success" role="status">{t.common.saved}</p>}

      <div className="flex items-center gap-3">
        <button type="button" onClick={submit} disabled={pending || locked} className={primaryBtn}>
          {pending ? t.common.saving : invoice ? t.common.saveChanges : tf.create}
        </button>
        <button type="button" onClick={() => router.back()} className="text-sm text-text-muted hover:text-text-primary">
          {t.common.back}
        </button>
        {locked && <span className="text-xs text-text-muted">{tf.lockedNote}</span>}
      </div>
    </div>
  )
}

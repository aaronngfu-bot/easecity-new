'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createQuote, updateQuote } from '@/actions/quotes'
import { LineItemsEditor, fromItemRows, toItemRows, type ItemRow } from '@/components/admin/LineItemsEditor'
import { inputCls, labelCls, primaryBtn } from '@/components/admin/form-styles'
import { isoDay, oneMonthAfter } from '@/lib/dates'
import { PAYMENT_TERMS_PRESETS, isPaymentTermsKind, paymentTermsText, type PaymentTermsKind } from '@/lib/payment-terms'

/**
 * Shared create/edit form for quotes. Create redirects to the new quote's
 * page (where the signatory and PDF preview live); edit saves in place.
 */
export function QuoteForm({
  quote,
}: {
  quote?: {
    id: string
    clientName: string
    clientEmail: string | null
    clientPhone: string | null
    language: string
    currency: string
    items: { description: string; qty: number; unitPrice: number }[]
    notes: string | null
    validUntil: string | null
    paymentMode: string
    paymentTermsKind: string
    paymentTermsCustom: string | null
    status: string
  }
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const [clientName, setClientName] = useState(quote?.clientName ?? '')
  const [clientEmail, setClientEmail] = useState(quote?.clientEmail ?? '')
  const [clientPhone, setClientPhone] = useState(quote?.clientPhone ?? '')
  const [language, setLanguage] = useState(quote?.language ?? 'en')
  const [currency, setCurrency] = useState(quote?.currency ?? 'hkd')
  const [paymentMode, setPaymentMode] = useState(quote?.paymentMode ?? 'none')
  const [termsKind, setTermsKind] = useState<PaymentTermsKind>(
    quote && isPaymentTermsKind(quote.paymentTermsKind) ? quote.paymentTermsKind : 'standard',
  )
  const [termsCustom, setTermsCustom] = useState(quote?.paymentTermsCustom ?? '')
  const [notes, setNotes] = useState(quote?.notes ?? '')
  // Blank = one month after issue (the server and PDF apply the same rule).
  const [validUntil, setValidUntil] = useState(
    quote?.validUntil ? quote.validUntil.slice(0, 10) : quote ? '' : isoDay(oneMonthAfter(new Date())),
  )
  const [items, setItems] = useState<ItemRow[]>(toItemRows(quote?.items ?? []))

  const locked = quote ? ['confirmed', 'converted', 'paid', 'cancelled'].includes(quote.status) : false

  // Blank sample template — a fillable skeleton the team edits per quote.
  // Only fills empty fields; never overwrites typed content.
  const loadSample = () => {
    if (locked) return
    setClientName((v) => v || 'Client Company Ltd 客戶有限公司')
    setClientEmail((v) => v || 'contact@client.com')
    setNotes((v) =>
      v ||
      'Quotation includes two rounds of design revisions. Hosting and third-party subscription fees are billed at cost.\n報價已包括兩次設計修改；代管及第三方訂閱費用實報實銷。'
    )
    setItems((prev) =>
      prev.map((it, i) =>
        it.description || it.price
          ? it
          : [
              { description: 'Service / deliverable one 項目一\n- Scope detail 範圍細項\n- Second detail 第二細項', qty: '1', price: '0.00' },
              { description: 'Service / deliverable two 項目二（可刪）', qty: '1', price: '0.00' },
            ][i] ?? it,
      ),
    )
  }

  const submit = () =>
    startTransition(async () => {
      setError(null)
      try {
        const payload = {
          clientName, clientEmail, clientPhone,
          language: language as 'en' | 'zh' | 'zh-CN',
          currency, notes, validUntil: validUntil || undefined,
          paymentMode: paymentMode as 'none' | 'stripe',
          paymentTermsKind: termsKind,
          paymentTermsCustom: termsKind === 'custom' ? termsCustom : undefined,
          items: fromItemRows(items),
        }
        if (quote) {
          await updateQuote(quote.id, payload)
          setSaved(true)
          setTimeout(() => setSaved(false), 3000)
          router.refresh()
        } else {
          const res = await createQuote(payload)
          router.push(`/admin/quotes/${res.id}`)
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Save failed')
      }
    })

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelCls}>Client name *</span>
          <input value={clientName} onChange={(e) => setClientName(e.target.value)} disabled={locked} className={inputCls} placeholder="Acme Ltd / 陳先生" />
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>Client email</span>
          <input value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} disabled={locked} type="email" className={inputCls} placeholder="client@example.com" />
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>Client phone</span>
          <input value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} disabled={locked} className={inputCls} placeholder="+852…" />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="space-y-1.5">
            <span className={labelCls}>Language</span>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} disabled={locked} className={inputCls}>
              <option value="en">EN</option>
              <option value="zh">繁中</option>
              <option value="zh-CN">简体</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className={labelCls}>Currency</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={locked} className={inputCls}>
              <option value="hkd">HKD</option>
              <option value="usd">USD</option>
              <option value="cny">CNY</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className={labelCls}>Valid until</span>
            <input value={validUntil} onChange={(e) => setValidUntil(e.target.value)} disabled={locked} type="date" className={inputCls} />
          </label>
        </div>
      </div>

      <LineItemsEditor
        items={items}
        onChange={setItems}
        currency={currency}
        locked={locked}
        extraActions={
          <button type="button" onClick={loadSample} className="text-xs text-text-muted underline-offset-2 hover:text-signal hover:underline">
            Load blank sample
          </button>
        }
      />

      <div className="space-y-2 rounded-lg border border-border p-4">
        <label className="block space-y-1.5">
          <span className={labelCls}>Payment terms 付款條款 · printed on the quote, prevails under T&amp;C clause 4</span>
          <select value={termsKind} onChange={(e) => setTermsKind(e.target.value as PaymentTermsKind)} disabled={locked} className={inputCls}>
            <option value="standard">{PAYMENT_TERMS_PRESETS.standard.label}</option>
            <option value="po">{PAYMENT_TERMS_PRESETS.po.label}</option>
            <option value="custom">Custom 自訂</option>
          </select>
        </label>
        {termsKind === 'custom' ? (
          <textarea
            value={termsCustom}
            onChange={(e) => setTermsCustom(e.target.value)}
            disabled={locked}
            rows={2}
            className={`${inputCls} resize-y`}
            placeholder="e.g. 30% on acceptance, 40% on design sign-off, 30% on delivery; each invoice due within 14 days."
          />
        ) : (
          <p className="text-xs leading-relaxed text-text-secondary">
            {paymentTermsText(termsKind, null, language === 'en' ? 'en' : 'zh')}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelCls}>Payment</span>
          <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} disabled={locked} className={inputCls}>
            <option value="none">Offline / invoice later</option>
            <option value="stripe">Stripe Checkout (pay online)</option>
          </select>
        </label>
        <label className="space-y-1.5">
          <span className={labelCls}>Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} disabled={locked} rows={2} className={`${inputCls} resize-none`} placeholder="Scope, assumptions, timeline…" />
        </label>
      </div>

      {error && <p className="text-sm text-status-danger" role="alert">{error}</p>}
      {saved && <p className="text-sm text-status-success" role="status">Saved</p>}

      <div className="flex items-center gap-3">
        <button type="button" onClick={submit} disabled={pending || locked} className={primaryBtn}>
          {pending ? 'Saving…' : quote ? 'Save changes' : 'Create quote'}
        </button>
        <button type="button" onClick={() => router.back()} className="text-sm text-text-muted hover:text-text-primary">
          Back
        </button>
        {locked && <span className="text-xs text-text-muted">This quote is locked (already {quote?.status})</span>}
      </div>
    </div>
  )
}

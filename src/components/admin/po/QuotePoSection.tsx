'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ClipboardList, Paperclip, Plus, Trash2 } from 'lucide-react'
import { addPurchaseOrder } from '@/actions/purchase-orders'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { StatusBadge } from '@/components/admin/DocStatus'
import { inputCls, labelCls } from '@/components/admin/form-styles'
import { useAdminT } from '@/components/admin/useAdminT'
import { adminDate } from '@/lib/admin-i18n'
import { formatMoney } from '@/lib/line-items'
import { parseAmount } from '@/lib/purchase-orders'
import { PoFilePicker, checkPoFiles, uploadPoFiles } from './po-upload'

export interface QuotePoRow {
  id: string
  number: string
  status: string
  issuedOn: string | null
  amount: number | null
  stagesDone: number
  stagesTotal: number
  files: number
}

type StageRow = { title: string; amount: string; dueDate: string }

const hkToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Hong_Kong' })
const addBtn =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-signal/40 bg-signal/15 px-3 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25 disabled:opacity-40'

/** Purchase orders on a quote: list with progress, and the "record a PO" form. */
export function QuotePoSection({
  quoteId,
  quoteNumber,
  quoteStatus,
  currency,
  legacyPoNumber,
  pos,
}: {
  quoteId: string
  quoteNumber: string
  quoteStatus: string
  currency: string
  legacyPoNumber: string | null
  pos: QuotePoRow[]
}) {
  const router = useRouter()
  const { lang, t } = useAdminT()
  const tp = t.po
  const cur = currency.toUpperCase()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const [number, setNumber] = useState(legacyPoNumber ?? '')
  const [issuedOn, setIssuedOn] = useState(hkToday())
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [checks, setChecks] = useState({ number: false, scope: false, terms: false })
  const [stages, setStages] = useState<StageRow[]>([{ title: tp.defaultStage, amount: '', dueDate: '' }])
  const [files, setFiles] = useState<File[]>([])

  const accepts = ['draft', 'sent'].includes(quoteStatus)
  const err = (code: string) => tp.errors[code] ?? tp.errors.FAILED

  const submit = () =>
    start(async () => {
      setError(null)
      if (!number.trim()) return setError(err('PO_NUMBER'))
      if (!checks.number || !checks.scope || !checks.terms) return setError(err('CHECKS'))
      if (!files.length) return setError(err('PO_FILE_REQUIRED'))
      const bad = checkPoFiles(files)
      if (bad) return setError(err(bad))
      const poAmount = parseAmount(amount)
      const stageInput = stages.filter((s) => s.title.trim()).map((s) => ({ title: s.title, amount: parseAmount(s.amount), dueDate: s.dueDate || null }))
      if (!stageInput.length) return setError(err('STAGE_REQUIRED'))
      if (Number.isNaN(poAmount) || stageInput.some((s) => Number.isNaN(s.amount))) return setError(err('INVALID_AMOUNT'))

      const uploaded = await uploadPoFiles(files, quoteNumber)
      if ('error' in uploaded) return setError(err(uploaded.error))
      const res = await addPurchaseOrder(quoteId, { number, issuedOn, amount: poAmount, note, checks, stages: stageInput, files: uploaded })
      if (!res.ok) return setError(err(res.error))
      setOpen(false)
      router.push(`/admin/purchase-orders/${res.id}`)
    })

  const box = (key: keyof typeof checks, label: string) => (
    <label className="flex items-start gap-2 text-xs leading-relaxed text-text-secondary">
      <input type="checkbox" checked={checks[key]} onChange={(e) => setChecks((c) => ({ ...c, [key]: e.target.checked }))} className="mt-0.5 accent-[var(--signal)]" />
      {label}
    </label>
  )
  const setStage = (i: number, patch: Partial<StageRow>) => setStages((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-xs leading-relaxed text-text-muted">{tp.intro}</p>
        {quoteStatus !== 'cancelled' && (
          <button type="button" onClick={() => { setError(null); setOpen(true) }} className={addBtn}>
            <Plus size={14} aria-hidden /> {tp.add.replace(/^\+\s*/, '')}
          </button>
        )}
      </div>

      {legacyPoNumber && !pos.some((p) => p.number === legacyPoNumber) && (
        <p className="rounded-md border border-status-warning/30 bg-status-warning/5 p-2.5 text-xs text-status-warning">{tp.legacy(legacyPoNumber)}</p>
      )}

      {pos.length === 0 ? (
        <p className="text-sm text-text-muted">{tp.none}</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {pos.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/purchase-orders/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-bg-void/60">
                <ClipboardList size={15} className="shrink-0 text-text-muted" aria-hidden />
                <span className="font-mono text-sm text-text-primary">{p.number}</span>
                <StatusBadge kind="po" status={p.status} lang={lang} />
                <span className="text-xs text-text-muted">{p.issuedOn ? adminDate(new Date(p.issuedOn), lang) : ''}</span>
                <span className="flex min-w-[160px] flex-1 items-center gap-2">
                  <span className="h-1.5 w-24 overflow-hidden rounded-full bg-bg-elevated" aria-hidden>
                    <span className="block h-full rounded-full bg-status-success" style={{ width: `${p.stagesTotal ? (p.stagesDone / p.stagesTotal) * 100 : 0}%` }} />
                  </span>
                  <span className="text-xs text-text-secondary">{tp.progress(p.stagesDone, p.stagesTotal)}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-text-muted"><Paperclip size={12} aria-hidden /> {tp.files(p.files)}</span>
                {p.amount != null && <span className="text-sm tabular-nums text-text-primary">{cur} {formatMoney(p.amount)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={open}
        form
        wide
        title={tp.addTitle}
        confirmLabel={pending ? tp.recording : tp.record}
        pending={pending}
        onClose={() => setOpen(false)}
        onConfirm={submit}
        body={
          <div className="space-y-4">
            <p className={`rounded-md border p-2.5 text-xs ${accepts ? 'border-status-warning/30 bg-status-warning/5 text-status-warning' : 'border-border text-text-muted'}`}>
              {accepts ? tp.acceptsQuote : tp.additional}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className={labelCls}>{tp.number} <span className="text-status-danger">*</span></span>
                <input data-autofocus value={number} onChange={(e) => setNumber(e.target.value)} maxLength={80} placeholder="PO-2026-00123" className={`${inputCls} font-mono`} />
              </label>
              <label className="space-y-1">
                <span className={labelCls}>{tp.issuedOn}</span>
                <input type="date" value={issuedOn} max={hkToday()} onChange={(e) => setIssuedOn(e.target.value)} className={inputCls} />
              </label>
              <label className="space-y-1">
                <span className={labelCls}>{tp.amount} · {cur}</span>
                <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="12,000.00" className={`${inputCls} tabular-nums`} />
                <span className="block text-[11px] text-text-muted">{tp.amountHint}</span>
              </label>
              <label className="space-y-1">
                <span className={labelCls}>{tp.note}</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} className={inputCls} />
              </label>
            </div>

            <PoFilePicker files={files} onChange={setFiles} label={tp.document} hint={tp.documentHint} chooseLabel={tp.chooseFiles} removeLabel={tp.removeFile} required />

            <div className="space-y-1.5">
              {box('number', tp.checkNumber(quoteNumber))}
              {box('scope', tp.checkScope)}
              {box('terms', tp.checkTerms)}
            </div>

            <fieldset className="space-y-2">
              <legend className={labelCls}>{tp.stagesTitle}</legend>
              <p className="text-[11px] leading-relaxed text-text-muted">{tp.stagesHint}</p>
              {stages.map((s, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <input aria-label={`${tp.stageTitle} ${i + 1}`} value={s.title} onChange={(e) => setStage(i, { title: e.target.value })} maxLength={200} placeholder={tp.stageTitlePlaceholder} className={`${inputCls} min-w-[180px] flex-1`} />
                  <input aria-label={`${tp.stageAmount} ${i + 1}`} value={s.amount} onChange={(e) => setStage(i, { amount: e.target.value })} inputMode="decimal" placeholder={`${tp.stageAmount} (${cur})`} className={`${inputCls} !w-32 tabular-nums`} />
                  <input aria-label={`${tp.stageDue} ${i + 1}`} title={tp.stageDue} type="date" value={s.dueDate} onChange={(e) => setStage(i, { dueDate: e.target.value })} className={`${inputCls} !w-40`} />
                  <button
                    type="button"
                    onClick={() => setStages((rows) => rows.filter((_, j) => j !== i))}
                    disabled={stages.length === 1}
                    aria-label={`${tp.removeRow} ${i + 1}`}
                    className="p-1 text-text-muted transition-colors hover:text-status-danger disabled:opacity-30"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setStages((rows) => [...rows, { title: '', amount: '', dueDate: '' }])} className="text-xs text-signal hover:underline">
                {tp.addStageRow}
              </button>
            </fieldset>

            {error && <p role="alert" className="text-xs text-status-danger">{error}</p>}
          </div>
        }
      />
    </div>
  )
}

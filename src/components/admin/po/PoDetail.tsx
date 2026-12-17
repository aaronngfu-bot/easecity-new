'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Ban, CheckCircle2, ChevronDown, FileSpreadsheet, FileText, Paperclip, Pencil, Play, Plus, RotateCcw, Trash2, Truck, Upload } from 'lucide-react'
import {
  addPoAttachments, addPoStage, cancelPurchaseOrder, completePoStage, deletePoAttachment, deletePoStage,
  invoicePoStage, recordPoStageDelivery, reopenPurchaseOrder, setPoStageProgress, updatePoStage, updatePurchaseOrder, type PoResult,
} from '@/actions/purchase-orders'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { StatusBadge } from '@/components/admin/DocStatus'
import { inputCls, labelCls } from '@/components/admin/form-styles'
import { useAdminT } from '@/components/admin/useAdminT'
import { adminDate, adminDateTime } from '@/lib/admin-i18n'
import { formatMoney } from '@/lib/line-items'
import { ATTACHMENT_KINDS, amountInput, parseAmount, type UploadedFile } from '@/lib/purchase-orders'
import { PoFilePicker, checkPoFiles, uploadPoFiles } from './po-upload'

export interface PoFileView {
  id: string
  name: string
  url: string
  kind: string
  stageId: string | null
  size: number | null
  uploadedBy: string | null
  createdAt: string
}

export interface PoStageView {
  id: string
  title: string
  description: string | null
  amount: number | null
  dueDate: string | null
  status: string
  deliveredAt: string | null
  deliveryNote: string | null
  completedAt: string | null
  confirmedBy: string | null
  confirmationText: string | null
  invoice: { id: string; number: string; status: string } | null
}

const btn =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary transition-colors hover:border-signal/50 hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
const smallBtn =
  'inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border px-2.5 py-1.5 text-xs text-text-secondary transition-colors hover:border-signal/50 hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
const primarySmall =
  'inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-status-success/40 bg-status-success/10 px-2.5 py-1.5 text-xs font-medium text-status-success transition-colors hover:bg-status-success/20 disabled:opacity-40'

const hkToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Hong_Kong' })
const dateInput = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Hong_Kong' }) : '')
const sizeText = (n: number | null) => (n == null ? '' : n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

/** Runs an action, maps its error code, refreshes on success. */
function usePoRun() {
  const router = useRouter()
  const { t } = useAdminT()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const text = (code: string) => t.po.errors[code] ?? t.po.errors.FAILED
  const run = (fn: () => Promise<PoResult<object> | { ok: false; error: string }>, onDone?: (res: PoResult<object>) => void) =>
    start(async () => {
      setError(null)
      const res = await fn()
      if (!res.ok) return setError(text(res.error))
      onDone?.(res)
      router.refresh()
    })
  /** Uploads picked files first; returns null (with the error set) if that fails. */
  const uploadFirst = async (files: File[], folder: string): Promise<UploadedFile[] | null> => {
    if (!files.length) return []
    const bad = checkPoFiles(files)
    if (bad) {
      setError(text(bad))
      return null
    }
    const up = await uploadPoFiles(files, folder)
    if ('error' in up) {
      setError(text(up.error))
      return null
    }
    return up
  }
  return { run, pending, error, setError, uploadFirst, start, text }
}

/* ─── Header: edit / cancel / reopen ────────────────────────────────────── */

export function PoHeaderActions({ po }: { po: { id: string; number: string; status: string; issuedOn: string | null; amount: number | null; note: string | null; currency: string } }) {
  const { t } = useAdminT()
  const tp = t.po
  const { run, pending, error, setError } = usePoRun()
  const [dialog, setDialog] = useState<'edit' | 'cancel' | 'reopen' | null>(null)
  const [form, setForm] = useState({ number: po.number, issuedOn: dateInput(po.issuedOn), amount: amountInput(po.amount), note: po.note ?? '' })
  const [reason, setReason] = useState('')
  const close = () => { setDialog(null); setError(null) }
  const errorLine = error && <p role="alert" className="mt-3 text-xs text-status-danger">{error}</p>

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={btn} onClick={() => { setForm({ number: po.number, issuedOn: dateInput(po.issuedOn), amount: amountInput(po.amount), note: po.note ?? '' }); setDialog('edit') }}>
        <Pencil size={14} aria-hidden /> {tp.edit}
      </button>
      {po.status === 'cancelled' ? (
        <button type="button" className={btn} onClick={() => setDialog('reopen')}><RotateCcw size={14} aria-hidden /> {tp.reopenPo}</button>
      ) : (
        <button type="button" className={btn} onClick={() => setDialog('cancel')}><Ban size={14} aria-hidden /> {tp.cancelPo}</button>
      )}

      <ConfirmDialog
        open={dialog === 'edit'}
        form
        title={`${tp.edit} · ${po.number}`}
        confirmLabel={tp.save}
        pending={pending}
        onClose={close}
        onConfirm={() => {
          const amount = parseAmount(form.amount)
          if (Number.isNaN(amount)) return setError(tp.errors.INVALID_AMOUNT)
          run(() => updatePurchaseOrder(po.id, { ...form, issuedOn: form.issuedOn || null, amount }), close)
        }}
        body={
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className={labelCls}>{tp.number}</span>
              <input data-autofocus value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} maxLength={80} className={`${inputCls} font-mono`} />
            </label>
            <label className="space-y-1">
              <span className={labelCls}>{tp.issuedOn}</span>
              <input type="date" value={form.issuedOn} max={hkToday()} onChange={(e) => setForm({ ...form, issuedOn: e.target.value })} className={inputCls} />
            </label>
            <label className="space-y-1">
              <span className={labelCls}>{tp.amount} · {po.currency.toUpperCase()}</span>
              <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} inputMode="decimal" className={`${inputCls} tabular-nums`} />
            </label>
            <label className="space-y-1">
              <span className={labelCls}>{tp.note}</span>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={2000} className={inputCls} />
            </label>
            <div className="sm:col-span-2">{errorLine}</div>
          </div>
        }
      />
      <ConfirmDialog
        open={dialog === 'cancel'}
        form
        danger
        title={tp.cancelTitle}
        confirmLabel={tp.cancelPo}
        pending={pending}
        onClose={close}
        onConfirm={() => run(() => cancelPurchaseOrder(po.id, reason), close)}
        body={
          <div className="space-y-3">
            <p>{tp.cancelBody}</p>
            <label className="block space-y-1">
              <span className={labelCls}>{tp.reason}</span>
              <input data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={tp.reasonPlaceholder} className={inputCls} />
            </label>
            {errorLine}
          </div>
        }
      />
      <ConfirmDialog
        open={dialog === 'reopen'}
        title={tp.reopenTitle}
        body={<>{tp.reopenBody}{errorLine}</>}
        confirmLabel={tp.reopenPo}
        pending={pending}
        onClose={close}
        onConfirm={() => run(() => reopenPurchaseOrder(po.id), close)}
      />
    </div>
  )
}

/* ─── Documents ─────────────────────────────────────────────────────────── */

export function PoDocuments({ poId, poNumber, files, stages }: { poId: string; poNumber: string; files: PoFileView[]; stages: { id: string; title: string }[] }) {
  const { lang, t } = useAdminT()
  const tp = t.po
  const { run, pending, error, setError, uploadFirst, start } = usePoRun()
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState<string>('delivery')
  const [stageId, setStageId] = useState('')
  const [picked, setPicked] = useState<File[]>([])
  const [removing, setRemoving] = useState<PoFileView | null>(null)
  const stageTitle = new Map(stages.map((s) => [s.id, s.title]))
  const close = () => { setAdding(false); setError(null) }

  const submit = () =>
    start(async () => {
      if (!picked.length) return setError(tp.errors.FILE_REQUIRED)
      const up = await uploadFirst(picked, poNumber)
      if (!up) return
      run(() => addPoAttachments(poId, { kind, stageId: stageId || null, files: up }), () => { setPicked([]); close() })
    })

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-text-primary">{tp.sections.documents}</p>
        <button type="button" className={smallBtn} onClick={() => { setPicked([]); setAdding(true) }}>
          <Upload size={13} aria-hidden /> {tp.upload}
        </button>
      </div>
      {files.length === 0 ? (
        <p className="text-sm text-text-muted">{tp.noFiles}</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {files.map((f) => (
            <li key={f.id} className="flex items-start gap-3 px-3 py-2.5">
              <FileText size={15} className={`mt-0.5 shrink-0 ${f.kind === 'po' ? 'text-signal' : 'text-text-muted'}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="block truncate text-sm text-text-primary hover:text-signal">{f.name}</a>
                <p className="text-[11px] text-text-muted">
                  {tp.kinds[f.kind] ?? f.kind}
                  {f.stageId && stageTitle.get(f.stageId) && <> · {stageTitle.get(f.stageId)}</>}
                  {' · '}{adminDateTime(new Date(f.createdAt), lang)}
                  {f.uploadedBy && <> · {tp.uploadedBy(f.uploadedBy)}</>}
                  {f.size != null && <> · {sizeText(f.size)}</>}
                </p>
              </div>
              <button type="button" onClick={() => setRemoving(f)} aria-label={`${tp.deleteFile} ${f.name}`} title={tp.deleteFile} className="shrink-0 p-1 text-text-muted transition-colors hover:text-status-danger">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={adding}
        form
        title={tp.uploadTitle}
        confirmLabel={pending ? tp.recording : tp.upload}
        pending={pending}
        onClose={close}
        onConfirm={submit}
        body={
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className={labelCls}>{tp.kind}</span>
                <select value={kind} onChange={(e) => setKind(e.target.value)} className={inputCls}>
                  {ATTACHMENT_KINDS.map((k) => <option key={k} value={k}>{tp.kinds[k]}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className={labelCls}>{tp.forStage}</span>
                <select value={stageId} onChange={(e) => setStageId(e.target.value)} className={inputCls}>
                  <option value="">{tp.wholePo}</option>
                  {stages.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </label>
            </div>
            <PoFilePicker files={picked} onChange={setPicked} label={tp.chooseFiles} hint={tp.documentHint.replace(/^[^:：]+[:：]\s*/, '')} chooseLabel={tp.chooseFiles} removeLabel={tp.removeFile} required />
            {error && <p role="alert" className="text-xs text-status-danger">{error}</p>}
          </div>
        }
      />
      <ConfirmDialog
        open={!!removing}
        danger
        title={tp.deleteFileTitle(removing?.name ?? '')}
        body={<>{tp.deleteFileBody}{error && <p role="alert" className="mt-3 text-xs text-status-danger">{error}</p>}</>}
        confirmLabel={tp.deleteFile}
        pending={pending}
        onClose={() => { setRemoving(null); setError(null) }}
        onConfirm={() => removing && run(() => deletePoAttachment(removing.id), () => setRemoving(null))}
      />
    </div>
  )
}

/* ─── Stages ────────────────────────────────────────────────────────────── */

function FileLinks({ files }: { files: PoFileView[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
      {files.map((f) => (
        <li key={f.id}>
          <a href={f.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-signal hover:underline">
            <Paperclip size={11} aria-hidden /> {f.name}
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Delivery or confirmation record on a stage: label, text (collapsed when long), files. */
function RecordBox({ label, text, files, expanded, onToggle, more, less }: {
  label: React.ReactNode
  text: string | null
  files: PoFileView[]
  expanded: boolean
  onToggle: () => void
  more: string
  less: string
}) {
  const long = (text?.length ?? 0) > 280 || (text?.split('\n').length ?? 0) > 5
  return (
    <div className="mt-3 rounded-md border border-border bg-bg-void/60 p-3">
      <p className="text-[11px] font-medium text-text-muted">{label}</p>
      {text && (
        <>
          <p className={`mt-1.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-text-secondary ${long && !expanded ? 'line-clamp-5' : ''}`}>{text}</p>
          {long && (
            <button type="button" onClick={onToggle} aria-expanded={expanded} className="mt-1 inline-flex items-center gap-0.5 text-[11px] text-signal hover:underline">
              {expanded ? less : more}
              <ChevronDown size={11} className={expanded ? 'rotate-180' : ''} aria-hidden />
            </button>
          )}
        </>
      )}
      {files.length > 0 && <FileLinks files={files} />}
    </div>
  )
}

type StageDialog =
  | { kind: 'add' }
  | { kind: 'edit'; stage: PoStageView }
  | { kind: 'deliver'; stage: PoStageView }
  | { kind: 'complete'; stage: PoStageView }
  | { kind: 'reopen'; stage: PoStageView }
  | { kind: 'invoice'; stage: PoStageView }
  | { kind: 'remove'; stage: PoStageView }

export function PoStages({
  poId,
  poNumber,
  poStatus,
  currency,
  stages,
  files,
}: {
  poId: string
  poNumber: string
  poStatus: string
  currency: string
  stages: PoStageView[]
  files: PoFileView[]
}) {
  const { lang, t } = useAdminT()
  const tp = t.po
  const ts = tp.stage
  const cur = currency.toUpperCase()
  const { run, pending, error, setError, uploadFirst, start } = usePoRun()
  const [dialog, setDialog] = useState<StageDialog | null>(null)
  const [form, setForm] = useState({ title: '', description: '', amount: '', dueDate: '' })
  const [confirm, setConfirm] = useState({ completedOn: hkToday(), confirmedBy: '', text: '' })
  const [delivery, setDelivery] = useState({ deliveredOn: hkToday(), note: '' })
  const [picked, setPicked] = useState<File[]>([])
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const locked = poStatus === 'cancelled'
  const close = () => { setDialog(null); setError(null) }
  const errorLine = error && <p role="alert" className="mt-3 text-xs text-status-danger">{error}</p>

  const openForm = (d: StageDialog) => {
    const s = 'stage' in d ? d.stage : null
    setForm({ title: s?.title ?? '', description: s?.description ?? '', amount: amountInput(s?.amount), dueDate: dateInput(s?.dueDate ?? null) })
    setConfirm({ completedOn: hkToday(), confirmedBy: '', text: '' })
    setDelivery({ deliveredOn: dateInput(s?.deliveredAt ?? null) || hkToday(), note: s?.deliveryNote ?? '' })
    setPicked([])
    setError(null)
    setDialog(d)
  }

  const saveStage = () => {
    const amount = parseAmount(form.amount)
    if (Number.isNaN(amount)) return setError(tp.errors.INVALID_AMOUNT)
    const input = { title: form.title, description: form.description, amount, dueDate: form.dueDate || null }
    if (dialog?.kind === 'edit') run(() => updatePoStage(dialog.stage.id, input), close)
    else run(() => addPoStage(poId, input), close)
  }

  const saveDelivery = (stage: PoStageView) =>
    start(async () => {
      const up = await uploadFirst(picked, poNumber)
      if (!up) return
      run(() => recordPoStageDelivery(stage.id, { deliveredOn: delivery.deliveredOn || null, note: delivery.note, files: up }), close)
    })

  const completeStage = (stage: PoStageView) =>
    start(async () => {
      if (!confirm.text.trim() && !picked.length) return setError(tp.errors.CONFIRMATION_REQUIRED)
      const up = await uploadFirst(picked, poNumber)
      if (!up) return
      run(() => completePoStage(stage.id, { completedOn: confirm.completedOn, confirmedBy: confirm.confirmedBy, confirmationText: confirm.text, files: up }), close)
    })

  const now = Date.now()
  const body = (d: StageDialog | null): React.ReactNode => {
    if (!d) return null
    if (d.kind === 'add' || d.kind === 'edit') {
      return (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className={labelCls}>{tp.stageTitle}</span>
            <input data-autofocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} placeholder={tp.stageTitlePlaceholder} className={inputCls} />
          </label>
          <label className="block space-y-1">
            <span className={labelCls}>{ts.description}</span>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={2000} rows={2} className={inputCls} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className={labelCls}>{tp.stageAmount} · {cur}</span>
              <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} inputMode="decimal" disabled={d.kind === 'edit' && !!d.stage.invoice} className={`${inputCls} tabular-nums`} />
            </label>
            <label className="space-y-1">
              <span className={labelCls}>{tp.stageDue}</span>
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={inputCls} />
            </label>
          </div>
          {errorLine}
        </div>
      )
    }
    if (d.kind === 'deliver') {
      return (
        <div className="space-y-4">
          <p>{ts.deliverIntro}</p>
          <label className="block space-y-1 sm:max-w-[220px]">
            <span className={labelCls}>{ts.deliveredOn}</span>
            <input type="date" value={delivery.deliveredOn} max={hkToday()} onChange={(e) => setDelivery({ ...delivery, deliveredOn: e.target.value })} className={inputCls} />
          </label>
          <label className="block space-y-1">
            <span className={labelCls}>{ts.deliveryNote}</span>
            <textarea data-autofocus value={delivery.note} onChange={(e) => setDelivery({ ...delivery, note: e.target.value })} maxLength={20000} rows={5} placeholder={ts.deliveryNotePlaceholder} className={`${inputCls} text-sm leading-relaxed`} />
          </label>
          <PoFilePicker
            files={picked}
            onChange={setPicked}
            label={ts.deliveryFiles}
            hint={files.some((f) => f.stageId === d.stage.id && f.kind === 'delivery') ? ts.deliveryFilesHint : undefined}
            chooseLabel={tp.chooseFiles}
            removeLabel={tp.removeFile}
          />
          {errorLine}
        </div>
      )
    }
    if (d.kind === 'complete') {
      return (
        <div className="space-y-4">
          <p>{ts.completeIntro}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className={labelCls}>{ts.completedOn}</span>
              <input type="date" value={confirm.completedOn} max={hkToday()} onChange={(e) => setConfirm({ ...confirm, completedOn: e.target.value })} className={inputCls} />
            </label>
            <label className="space-y-1">
              <span className={labelCls}>{ts.confirmedBy}</span>
              <input value={confirm.confirmedBy} onChange={(e) => setConfirm({ ...confirm, confirmedBy: e.target.value })} maxLength={160} placeholder={ts.confirmedByPlaceholder} className={inputCls} />
            </label>
          </div>
          <label className="block space-y-1">
            <span className={labelCls}>{ts.confirmation}</span>
            <textarea data-autofocus value={confirm.text} onChange={(e) => setConfirm({ ...confirm, text: e.target.value })} maxLength={20000} rows={6} placeholder={ts.confirmationPlaceholder} className={`${inputCls} font-mono text-xs leading-relaxed`} />
          </label>
          <PoFilePicker files={picked} onChange={setPicked} label={ts.confirmationFiles} chooseLabel={tp.chooseFiles} removeLabel={tp.removeFile} />
          {errorLine}
        </div>
      )
    }
    if (d.kind === 'invoice') return <>{ts.invoiceBody(`${cur} ${formatMoney(d.stage.amount ?? 0)}`)}{errorLine}</>
    if (d.kind === 'reopen') return <>{ts.reopenBody}{errorLine}</>
    return <>{ts.removeBody}{errorLine}</>
  }

  const dialogProps = (d: StageDialog | null) => {
    if (!d) return { title: '', label: '', onConfirm: () => {} }
    switch (d.kind) {
      case 'add': return { title: ts.addTitle, label: tp.save, onConfirm: saveStage, form: true }
      case 'edit': return { title: ts.editTitle, label: tp.save, onConfirm: saveStage, form: true }
      case 'deliver': {
        const first = ['pending', 'in_progress'].includes(d.stage.status)
        return {
          title: first ? ts.deliverTitle(d.stage.title) : ts.editDeliveryTitle(d.stage.title),
          label: pending ? tp.recording : first ? ts.deliver : ts.saveDelivery,
          onConfirm: () => saveDelivery(d.stage), form: true, wide: true,
        }
      }
      case 'complete': return { title: ts.completeTitle(d.stage.title), label: pending ? tp.recording : ts.complete, onConfirm: () => completeStage(d.stage), form: true, wide: true }
      case 'reopen': return { title: ts.reopenTitle, label: ts.reopen, onConfirm: () => run(() => setPoStageProgress(d.stage.id, 'delivered'), close) }
      case 'invoice': return {
        title: ts.invoiceTitle(d.stage.title), label: ts.invoice,
        onConfirm: () => run(() => invoicePoStage(d.stage.id), (res) => { close(); if ('invoiceId' in res) window.location.href = `/admin/invoices/${res.invoiceId}` }),
      }
      case 'remove': return { title: ts.removeTitle(d.stage.title), label: ts.remove, onConfirm: () => run(() => deletePoStage(d.stage.id), close), danger: true }
    }
  }
  const dp = dialogProps(dialog)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-text-primary">{tp.sections.stages}</p>
        {!locked && (
          <button type="button" className={smallBtn} onClick={() => openForm({ kind: 'add' })}>
            <Plus size={13} aria-hidden /> {ts.add.replace(/^\+\s*/, '')}
          </button>
        )}
      </div>
      <ol className="space-y-3">
        {stages.map((s, i) => {
          const stageFiles = files.filter((f) => f.stageId === s.id)
          const deliveryFiles = stageFiles.filter((f) => f.kind === 'delivery')
          const confirmationFiles = stageFiles.filter((f) => f.kind === 'confirmation')
          const otherFiles = stageFiles.filter((f) => f.kind !== 'delivery' && f.kind !== 'confirmation')
          const overdue = s.dueDate && s.status !== 'completed' && new Date(s.dueDate).getTime() < now
          return (
            <li key={s.id} className={`rounded-lg border p-4 ${s.status === 'completed' ? 'border-status-success/25 bg-status-success/[0.03]' : 'border-border'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-text-muted">{String(i + 1).padStart(2, '0')}</span>
                    <p className="text-sm font-medium text-text-primary">{s.title}</p>
                    <StatusBadge kind="poStage" status={s.status} lang={lang} />
                  </div>
                  {s.description && <p className="whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">{s.description}</p>}
                  <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-text-muted">
                    {s.amount != null && <span className="tabular-nums text-text-primary">{cur} {formatMoney(s.amount)}</span>}
                    {s.dueDate && <span className={overdue ? 'text-status-danger' : ''}>{ts.due(adminDate(new Date(s.dueDate), lang))}{overdue && ` · ${ts.overdue}`}</span>}
                    {s.deliveredAt && <span>{ts.delivered(adminDate(new Date(s.deliveredAt), lang))}</span>}
                    {s.completedAt && <span className="text-status-success">{ts.completed(adminDate(new Date(s.completedAt), lang))}</span>}
                    {s.invoice && (
                      <Link href={`/admin/invoices/${s.invoice.id}`} className="inline-flex items-center gap-1 text-signal hover:underline">
                        <FileSpreadsheet size={12} aria-hidden /> {s.invoice.number}
                      </Link>
                    )}
                    {s.invoice && <StatusBadge kind="invoice" status={s.invoice.status} lang={lang} />}
                  </p>
                </div>
                {!locked && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {s.status === 'pending' && <button type="button" className={smallBtn} disabled={pending} onClick={() => run(() => setPoStageProgress(s.id, 'in_progress'))}><Play size={12} aria-hidden /> {ts.start}</button>}
                    <button type="button" className={smallBtn} onClick={() => openForm({ kind: 'deliver', stage: s })}>
                      <Truck size={12} aria-hidden /> {['pending', 'in_progress'].includes(s.status) ? ts.deliver : ts.editDelivery}
                    </button>
                    {s.status !== 'completed' && <button type="button" className={primarySmall} onClick={() => openForm({ kind: 'complete', stage: s })}><CheckCircle2 size={12} aria-hidden /> {ts.complete}</button>}
                    {s.status === 'completed' && <button type="button" className={smallBtn} onClick={() => openForm({ kind: 'reopen', stage: s })}><RotateCcw size={12} aria-hidden /> {ts.reopen}</button>}
                    {(!s.invoice || s.invoice.status === 'void') && (
                      <button
                        type="button"
                        className={smallBtn}
                        disabled={s.amount == null || s.amount <= 0}
                        title={s.amount == null || s.amount <= 0 ? ts.needsAmount : undefined}
                        onClick={() => openForm({ kind: 'invoice', stage: s })}
                      >
                        <FileSpreadsheet size={12} aria-hidden /> {ts.invoice}
                      </button>
                    )}
                    <button type="button" className={smallBtn} onClick={() => openForm({ kind: 'edit', stage: s })} aria-label={`${ts.edit} ${s.title}`} title={ts.edit}><Pencil size={12} /></button>
                    {s.status !== 'completed' && !s.invoice && stages.length > 1 && (
                      <button type="button" className={smallBtn} onClick={() => openForm({ kind: 'remove', stage: s })} aria-label={`${ts.remove} ${s.title}`} title={ts.remove}><Trash2 size={12} /></button>
                    )}
                  </div>
                )}
              </div>

              {(s.deliveryNote || deliveryFiles.length > 0) && (
                <RecordBox
                  label={<>{ts.deliveryLabel}{s.deliveredAt && <> · {adminDate(new Date(s.deliveredAt), lang)}</>}</>}
                  text={s.deliveryNote}
                  files={deliveryFiles}
                  expanded={!!expanded[`d-${s.id}`]}
                  onToggle={() => setExpanded((e) => ({ ...e, [`d-${s.id}`]: !e[`d-${s.id}`] }))}
                  more={ts.showMore}
                  less={ts.showLess}
                />
              )}
              {s.status === 'completed' && (s.confirmationText || s.confirmedBy || confirmationFiles.length > 0) && (
                <RecordBox
                  label={<>{ts.confirmationLabel}{s.confirmedBy && <> · {ts.by(s.confirmedBy)}</>}</>}
                  text={s.confirmationText}
                  files={confirmationFiles}
                  expanded={!!expanded[s.id]}
                  onToggle={() => setExpanded((e) => ({ ...e, [s.id]: !e[s.id] }))}
                  more={ts.showMore}
                  less={ts.showLess}
                />
              )}
              {otherFiles.length > 0 && <FileLinks files={otherFiles} />}
            </li>
          )
        })}
      </ol>

      <ConfirmDialog
        open={!!dialog}
        form={'form' in dp && dp.form}
        wide={'wide' in dp && dp.wide}
        danger={'danger' in dp && dp.danger}
        title={dp.title}
        confirmLabel={dp.label}
        pending={pending}
        onClose={close}
        onConfirm={dp.onConfirm}
        body={body(dialog)}
      />
    </div>
  )
}

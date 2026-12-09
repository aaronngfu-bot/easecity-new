'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, CalendarPlus, CheckCircle2, FileUp, RotateCcw, Send, Undo2 } from 'lucide-react'
import { extendQuote, markQuoteSent, recordQuoteAcceptance, reopenQuote, undoQuoteAcceptance, type QuoteStatusResult } from '@/actions/quotes'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { useAdminT } from '@/components/admin/useAdminT'
import { inputCls, labelCls } from '@/components/admin/form-styles'
import { SentChannelPicker } from '@/components/admin/SentChannelPicker'
import { CLAUSE_2_METHODS, STAFF_ACCEPTANCE_METHODS } from '@/lib/quote-acceptance'

type Dialog = 'sent' | 'accept' | 'undo' | 'reopen' | 'extend' | null

const btn =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary transition-colors hover:border-signal/50 hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
const primary =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-signal/40 bg-signal/15 px-3 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25 disabled:opacity-40'

/** Hong Kong "today" as YYYY-MM-DD, for the date field and its max. */
const hkToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Hong_Kong' })

/**
 * Status controls for quotes handled outside the system email and client
 * link: mark sent, record acceptance (with proof), undo, reopen, extend.
 * `?accept=1` on the page opens the acceptance form directly.
 */
export function QuoteStatusPanel({
  id,
  status,
  displayStatus,
  clientUploadedSignedCopy,
}: {
  id: string
  status: string
  displayStatus: string
  clientUploadedSignedCopy: boolean
}) {
  const router = useRouter()
  const { t } = useAdminT()
  const ts = t.quoteStatus
  const [dialog, setDialog] = useState<Dialog>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const [channel, setChannel] = useState<string>('message')
  const [via, setVia] = useState<string>('signed_copy')
  const [acceptedOn, setAcceptedOn] = useState(hkToday())
  const [acceptedBy, setAcceptedBy] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [reason, setReason] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const open = ['draft', 'sent'].includes(status)
  useEffect(() => {
    if (open && new URLSearchParams(window.location.search).get('accept') === '1') setDialog('accept')
  }, [open])

  const errorText = (code: string) => ts.errors[code] ?? ts.errors.FAILED
  const close = () => {
    setDialog(null)
    setError(null)
  }

  const run = (fn: () => Promise<QuoteStatusResult>) =>
    start(async () => {
      setError(null)
      const res = await fn()
      if (!res.ok) return setError(errorText(res.error))
      close()
      router.refresh()
    })

  const submitAcceptance = () =>
    run(async () => {
      let uploaded: { url: string; name: string } | null = null
      if (file) {
        if (file.size > 10 * 1024 * 1024) return { ok: false, error: 'FILE_TOO_LARGE' }
        const body = new FormData()
        body.append('file', file)
        const res = await fetch(`/api/admin/quotes/${id}/acceptance-file`, { method: 'POST', body })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) return { ok: false, error: data.error ?? 'UPLOAD_FAILED' }
        uploaded = data
      }
      return recordQuoteAcceptance(id, { via, acceptedOn, acceptedBy, note, file: uploaded })
    })

  const actions: React.ReactNode[] = []
  if (status === 'draft') {
    actions.push(
      <button key="sent" type="button" className={btn} onClick={() => setDialog('sent')}>
        <Send size={15} aria-hidden /> {ts.markSent}
      </button>,
    )
  }
  if (displayStatus === 'expired') {
    actions.push(
      <button key="extend" type="button" className={btn} onClick={() => setDialog('extend')}>
        <CalendarPlus size={15} aria-hidden /> {ts.extend}
      </button>,
    )
  }
  if (open) {
    actions.push(
      <button key="accept" type="button" className={primary} onClick={() => setDialog('accept')}>
        <CheckCircle2 size={15} aria-hidden /> {ts.record}
      </button>,
    )
  }
  if (status === 'confirmed') {
    actions.push(
      <button key="undo" type="button" className={btn} onClick={() => setDialog('undo')}>
        <Undo2 size={15} aria-hidden /> {ts.undo}
      </button>,
    )
  }
  if (status === 'cancelled') {
    actions.push(
      <button key="reopen" type="button" className={btn} onClick={() => setDialog('reopen')}>
        <RotateCcw size={15} aria-hidden /> {ts.reopen}
      </button>,
    )
  }

  const radio = 'flex cursor-pointer items-start gap-2 rounded-md border border-border px-3 py-2 text-sm text-text-secondary transition-colors has-[:checked]:border-signal/50 has-[:checked]:bg-signal/5 has-[:checked]:text-text-primary'
  const errorLine = error && <p role="alert" className="mt-3 text-xs text-status-danger">{error}</p>

  return (
    <div id="status" className="rounded-lg border border-border bg-bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl space-y-1">
          <p className="text-sm font-medium text-text-primary">{ts.title}</p>
          <p className="text-xs leading-relaxed text-text-muted">{ts.hints[displayStatus] ?? ''}</p>
          {clientUploadedSignedCopy && open && (
            <p className="flex items-start gap-1.5 pt-1 text-xs text-status-warning">
              <FileUp size={13} className="mt-0.5 shrink-0" aria-hidden /> {ts.signedCopyWaiting}
            </p>
          )}
        </div>
        {actions.length > 0 && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>

      <ConfirmDialog
        open={dialog === 'sent'}
        form
        title={ts.markSentTitle}
        confirmLabel={ts.markSent}
        pending={pending}
        onClose={close}
        onConfirm={() => run(() => markQuoteSent(id, channel))}
        body={
          <>
            <SentChannelPicker intro={ts.markSentBody} onChange={setChannel} />
            {errorLine}
          </>
        }
      />

      <ConfirmDialog
        open={dialog === 'accept'}
        form
        title={ts.recordTitle}
        confirmLabel={pending ? ts.recording : ts.record}
        pending={pending}
        onClose={close}
        onConfirm={submitAcceptance}
        body={
          <div className="space-y-4">
            <fieldset className="space-y-1.5">
              <legend className={`${labelCls} mb-1.5`}>{ts.via}</legend>
              {STAFF_ACCEPTANCE_METHODS.map((m) => (
                <label key={m} className={radio}>
                  <input type="radio" name="qs-via" checked={via === m} onChange={() => setVia(m)} className="mt-0.5 accent-[var(--signal)]" />
                  {ts.methods[m]}
                </label>
              ))}
              <p className="pt-1 text-[11px] leading-relaxed text-text-muted">{ts.poHint}</p>
            </fieldset>
            {!CLAUSE_2_METHODS.includes(via) && (
              <p className="flex items-start gap-1.5 rounded-md border border-status-warning/30 bg-status-warning/5 p-2.5 text-xs leading-relaxed text-status-warning">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden />
                {via === 'verbal' ? ts.verbalHint : ts.weakHint}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className={labelCls}>{ts.acceptedOn}</span>
                <input type="date" value={acceptedOn} max={hkToday()} onChange={(e) => setAcceptedOn(e.target.value)} className={inputCls} />
              </label>
              <label className="space-y-1">
                <span className={labelCls}>{ts.acceptedBy}</span>
                <input value={acceptedBy} onChange={(e) => setAcceptedBy(e.target.value)} maxLength={160} placeholder={ts.acceptedByPlaceholder} className={inputCls} />
              </label>
            </div>
            <label className="block space-y-1">
              <span className={labelCls}>{ts.note}</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2} placeholder={ts.notePlaceholder} className={inputCls} />
            </label>
            <div className="space-y-1">
              <span className={labelCls}>{ts.file}</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <button type="button" onClick={() => fileRef.current?.click()} className={btn}>
                  <FileUp size={14} aria-hidden /> {ts.chooseFile}
                </button>
                {file && (
                  <>
                    <span className="max-w-[220px] truncate text-xs text-text-secondary">{file.name}</span>
                    <button type="button" onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = '' }} className="text-xs text-text-muted hover:text-status-danger">
                      {ts.removeFile}
                    </button>
                  </>
                )}
              </div>
              <p className="text-[11px] text-text-muted">{ts.fileHint}</p>
            </div>
            {errorLine}
          </div>
        }
      />

      <ConfirmDialog
        open={dialog === 'undo'}
        form
        danger
        title={ts.undoTitle}
        confirmLabel={ts.undo}
        pending={pending}
        onClose={close}
        onConfirm={() => run(() => undoQuoteAcceptance(id, reason))}
        body={
          <div className="space-y-3">
            <p>{ts.undoBody}</p>
            <label className="block space-y-1">
              <span className={labelCls}>{ts.reason}</span>
              <input data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={ts.reasonPlaceholder} className={inputCls} />
            </label>
            {errorLine}
          </div>
        }
      />

      <ConfirmDialog
        open={dialog === 'reopen'}
        title={ts.reopenTitle}
        body={<>{ts.reopenBody}{errorLine}</>}
        confirmLabel={ts.reopen}
        pending={pending}
        onClose={close}
        onConfirm={() => run(() => reopenQuote(id))}
      />

      <ConfirmDialog
        open={dialog === 'extend'}
        title={ts.extendTitle}
        body={<>{ts.extendBody}{errorLine}</>}
        confirmLabel={ts.extend}
        pending={pending}
        onClose={close}
        onConfirm={() => run(() => extendQuote(id))}
      />
    </div>
  )
}

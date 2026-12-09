'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, Copy, ExternalLink, FileText, FileSpreadsheet, Link2Off, Mail, Trash2, XCircle } from 'lucide-react'
import { cancelQuote, deleteQuote, quoteLink, regenerateQuoteLink, sendQuote } from '@/actions/quotes'
import { createInvoiceFrom } from '@/actions/invoices'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { IssueReceiptButton } from '@/components/admin/IssueReceiptButton'

type Pending = null | 'send' | 'reset' | 'cancel' | 'delete' | 'invoice'

/**
 * Every quote action in one place, with a plain-language confirmation for
 * anything that emails the client, revokes a link or changes status.
 * `variant="bar"` — detail page toolbar; `variant="row"` — list row
 * (frequent actions inline, the rest under "More").
 */
export function QuoteActions({
  id,
  number,
  status,
  clientEmail,
  variant,
}: {
  id: string
  number: string
  status: string
  clientEmail: string | null
  variant: 'bar' | 'row'
}) {
  const router = useRouter()
  const [busy, startTransition] = useTransition()
  const [confirm, setConfirm] = useState<Pending>(null)
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const closed = ['cancelled', 'paid'].includes(status)
  const canSend = !['cancelled', 'converted', 'paid'].includes(status)
  const canCancel = !['paid', 'converted', 'cancelled'].includes(status)
  const canInvoice = !['paid', 'cancelled'].includes(status)

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [menuOpen])

  const flash = (ok: boolean, text: string) => {
    setToast({ ok, text })
    setTimeout(() => setToast(null), 5000)
  }

  const run = (fn: () => Promise<void>) =>
    startTransition(async () => {
      try {
        await fn()
      } catch (e) {
        flash(false, e instanceof Error ? e.message : 'Failed')
      }
      setConfirm(null)
      setMenuOpen(false)
    })

  const copyLink = () =>
    run(async () => {
      const { url } = await quoteLink(id)
      await navigator.clipboard.writeText(url)
      flash(true, 'Client link copied 已複製客戶連結')
    })
  const openClientPage = () =>
    run(async () => {
      const { url } = await quoteLink(id)
      window.open(url, '_blank', 'noopener')
    })
  const doSend = () =>
    run(async () => {
      await sendQuote(id)
      flash(true, `Sent to ${clientEmail} 已發送`)
      router.refresh()
    })
  const doReset = () =>
    run(async () => {
      const { url } = await regenerateQuoteLink(id)
      await navigator.clipboard.writeText(url).catch(() => {})
      flash(true, 'New link copied — the old one no longer works 新連結已複製')
      router.refresh()
    })
  const doCancel = () =>
    run(async () => {
      await cancelQuote(id)
      flash(true, 'Quote cancelled 已取消')
      router.refresh()
    })
  const doDelete = () =>
    run(async () => {
      await deleteQuote(id)
      if (variant === 'bar') router.push('/admin/quotes')
      else router.refresh()
    })
  const doInvoice = () =>
    run(async () => {
      const res = await createInvoiceFrom({ quoteId: id })
      router.push(`/admin/invoices/${res.id}`)
    })

  const btn =
    variant === 'bar'
      ? 'inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary transition-colors hover:border-signal/50 hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
      : 'inline-flex items-center gap-1 text-xs text-text-secondary transition-colors hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
  const icon = variant === 'bar' ? 15 : 12
  const item = 'flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-text-primary hover:bg-bg-void disabled:cursor-not-allowed disabled:opacity-40'

  const dialogs = (
    <>
      <ConfirmDialog
        open={confirm === 'send'}
        title={`Send ${number} to the client? 發送報價單？`}
        body={<>The quotation PDF and the online link will be emailed to <b>{clientEmail}</b>. The quote is marked <i>Sent</i>, and its T&amp;C are frozen at today&apos;s version. 報價單 PDF 及網上連結將電郵至客戶，狀態改為「已發送」，條款版本即時凍結。</>}
        confirmLabel="Send email 發送"
        pending={busy}
        onConfirm={doSend}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        title="Reset the client link? 重設客戶連結？"
        body="A new link is created and copied. The link the client already has will stop working — send them the new one. 系統會建立並複製新連結，客戶手上的舊連結將即時失效。"
        confirmLabel="Reset link 重設"
        danger
        pending={busy}
        onConfirm={doReset}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'cancel'}
        title={`Cancel ${number}? 取消報價單？`}
        body="The quote is marked Cancelled and the client can no longer accept it online. It stays in the system for your records. 狀態改為「已取消」，客戶不能再於網上接納；紀錄會保留。"
        confirmLabel="Cancel quote 取消報價"
        danger
        pending={busy}
        onConfirm={doCancel}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        title={`Delete ${number} permanently? 永久刪除？`}
        body="This cannot be undone. Invoices and orders made from it stay, without the link; receipts keep their own copy of what was paid. If you only want to stop it, cancel it instead. 刪除後無法復原。如只需停止，請改用「取消」。"
        confirmLabel="Delete 刪除"
        danger
        pending={busy}
        onConfirm={doDelete}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'invoice'}
        title={`Create an invoice from ${number}? 由報價單開發票？`}
        body="A draft invoice is created with the same client, items, PO number and signatory, due according to the quote's payment terms. The quote is marked Invoiced. You can edit the invoice before sending. 將建立草稿發票（客戶、項目、採購單編號、簽發人相同，到期日按付款條款），報價單狀態改為「已開票」。"
        confirmLabel="Create invoice 開發票"
        pending={busy}
        onConfirm={doInvoice}
        onClose={() => setConfirm(null)}
      />
    </>
  )

  const toastEl = toast && (
    <span role="status" className={`text-xs ${toast.ok ? 'text-status-success' : 'text-status-danger'}`}>{toast.text}</span>
  )

  if (variant === 'bar') {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <a href={`/api/quote/${id}/pdf`} target="_blank" rel="noopener noreferrer" className={btn} title="Open the English PDF">
            <FileText size={icon} /> PDF
          </a>
          <a href={`/api/quote/${id}/pdf?lang=zh`} target="_blank" rel="noopener noreferrer" className={btn} title="Open the Chinese PDF">
            <FileText size={icon} /> 中文 PDF
          </a>
          <button type="button" onClick={() => setConfirm('send')} disabled={!canSend || !clientEmail || busy} className={btn}
            title={!clientEmail ? 'Add a client email first' : !canSend ? 'This quote can no longer be sent' : 'Email the PDF and online link to the client'}>
            <Mail size={icon} /> Send to client
          </button>
          <button type="button" onClick={copyLink} disabled={busy} className={btn} title="Copy the client's link (for WhatsApp etc.)">
            <Copy size={icon} /> Copy link
          </button>
          <button type="button" onClick={openClientPage} disabled={busy} className={btn} title="See exactly what the client sees">
            <ExternalLink size={icon} /> Client view
          </button>
          {canInvoice && (
            <button type="button" onClick={() => setConfirm('invoice')} disabled={busy} className={btn} title="Raise an invoice from this quote">
              <FileSpreadsheet size={icon} /> Create invoice
            </button>
          )}
          {status === 'confirmed' && (
            <span className="inline-flex items-center rounded-lg border border-status-success/30 px-3 py-2">
              <IssueReceiptButton quoteId={id} />
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-4 text-xs">
          {toastEl}
          {!closed && (
            <button type="button" onClick={() => setConfirm('reset')} disabled={busy} className="inline-flex items-center gap-1 text-text-muted hover:text-status-warning disabled:opacity-40" title="Revoke the current client link and create a new one">
              <Link2Off size={12} /> Reset link
            </button>
          )}
          {canCancel && (
            <button type="button" onClick={() => setConfirm('cancel')} disabled={busy} className="inline-flex items-center gap-1 text-text-muted hover:text-status-warning disabled:opacity-40">
              <XCircle size={12} /> Cancel quote
            </button>
          )}
          <button type="button" onClick={() => setConfirm('delete')} disabled={busy} className="inline-flex items-center gap-1 text-status-danger/80 hover:text-status-danger disabled:opacity-40">
            <Trash2 size={12} /> Delete
          </button>
        </div>
        {dialogs}
      </div>
    )
  }

  return (
    <div className="flex items-center justify-end gap-3">
      {toastEl && <span className="max-w-[200px] truncate">{toastEl}</span>}
      <Link href={`/admin/quotes/${id}`} className="text-xs font-medium text-signal hover:text-signal-light">Open</Link>
      <a href={`/api/quote/${id}/pdf`} target="_blank" rel="noopener noreferrer" className={btn} title="Open the PDF">PDF</a>
      {canSend && clientEmail && (
        <button type="button" onClick={() => setConfirm('send')} disabled={busy} className={btn} title={`Email to ${clientEmail}`}>Send</button>
      )}
      <button type="button" onClick={copyLink} disabled={busy} className={btn} title="Copy the client's link">Copy link</button>
      {status === 'confirmed' && <IssueReceiptButton quoteId={id} />}
      <div className="relative" ref={menuRef}>
        <button type="button" onClick={() => setMenuOpen((o) => !o)} className={btn} aria-haspopup="menu" aria-expanded={menuOpen}>
          More <ChevronDown size={12} />
        </button>
        {menuOpen && (
          <div role="menu" className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-lg border border-border bg-bg-surface py-1 shadow-lg">
            {canInvoice && <button type="button" role="menuitem" className={item} onClick={() => setConfirm('invoice')}><FileSpreadsheet size={14} /> Create invoice</button>}
            <button type="button" role="menuitem" className={item} onClick={openClientPage}><ExternalLink size={14} /> Client view</button>
            {!closed && <button type="button" role="menuitem" className={item} onClick={() => setConfirm('reset')}><Link2Off size={14} /> Reset link</button>}
            {canCancel && <button type="button" role="menuitem" className={item} onClick={() => setConfirm('cancel')}><XCircle size={14} /> Cancel quote</button>}
            <button type="button" role="menuitem" className={`${item} text-status-danger`} onClick={() => setConfirm('delete')}><Trash2 size={14} /> Delete</button>
          </div>
        )}
      </div>
      {dialogs}
    </div>
  )
}

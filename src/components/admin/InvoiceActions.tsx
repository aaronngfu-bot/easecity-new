'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Ban, ChevronDown, Copy, FileText, Mail, Trash2 } from 'lucide-react'
import { deleteInvoice, invoiceLink, sendInvoice, voidInvoice } from '@/actions/invoices'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { IssueReceiptButton } from '@/components/admin/IssueReceiptButton'

type Pending = null | 'send' | 'void' | 'delete'

/** Invoice actions with plain-language confirmations; `bar` for the detail
 *  page, `row` for the list (rarer actions under "More"). */
export function InvoiceActions({
  id,
  number,
  status,
  clientEmail,
  hasReceipt,
  variant,
}: {
  id: string
  number: string
  status: string
  clientEmail: string | null
  hasReceipt: boolean
  variant: 'bar' | 'row'
}) {
  const router = useRouter()
  const [busy, startTransition] = useTransition()
  const [confirm, setConfirm] = useState<Pending>(null)
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const canSend = status !== 'void' && status !== 'paid'
  const canReceipt = !hasReceipt && status !== 'void' && status !== 'paid'
  const canVoid = status !== 'void' && status !== 'paid'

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
      const { url } = await invoiceLink(id)
      await navigator.clipboard.writeText(url)
      flash(true, 'Invoice link copied 已複製連結')
    })
  const doSend = () =>
    run(async () => {
      await sendInvoice(id)
      flash(true, `Sent to ${clientEmail} 已發送`)
      router.refresh()
    })
  const doVoid = () =>
    run(async () => {
      await voidInvoice(id)
      flash(true, 'Invoice voided 已作廢')
      router.refresh()
    })
  const doDelete = () =>
    run(async () => {
      await deleteInvoice(id)
      if (variant === 'bar') router.push('/admin/invoices')
      else router.refresh()
    })

  const btn =
    variant === 'bar'
      ? 'inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary transition-colors hover:border-signal/50 hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
      : 'inline-flex items-center gap-1 text-xs text-text-secondary transition-colors hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
  const item = 'flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-text-primary hover:bg-bg-void'

  const dialogs = (
    <>
      <ConfirmDialog
        open={confirm === 'send'}
        title={`Send ${number} to the client? 發送發票？`}
        body={<>The invoice PDF and its link will be emailed to <b>{clientEmail}</b>, and the invoice is marked <i>Sent</i>. 發票 PDF 及連結將電郵至客戶，狀態改為「已發送」。</>}
        confirmLabel="Send email 發送"
        pending={busy}
        onConfirm={doSend}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'void'}
        title={`Void ${number}? 作廢發票？`}
        body="The invoice stays on record but is no longer payable. Use this instead of deleting an invoice the client has already received. 發票會保留紀錄但不再需要付款。客戶已收到之發票，應作廢而非刪除。"
        confirmLabel="Void invoice 作廢"
        danger
        pending={busy}
        onConfirm={doVoid}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        title={`Delete ${number} permanently? 永久刪除？`}
        body="This cannot be undone. Receipts issued against it keep their own copy of the items. If the client has received it, void it instead. 刪除後無法復原。客戶已收到之發票，請改為作廢。"
        confirmLabel="Delete 刪除"
        danger
        pending={busy}
        onConfirm={doDelete}
        onClose={() => setConfirm(null)}
      />
    </>
  )
  const toastEl = toast && <span role="status" className={`text-xs ${toast.ok ? 'text-status-success' : 'text-status-danger'}`}>{toast.text}</span>

  if (variant === 'bar') {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <a href={`/api/invoice/${id}/pdf`} target="_blank" rel="noopener noreferrer" className={btn}><FileText size={15} /> PDF</a>
          <a href={`/api/invoice/${id}/pdf?lang=zh`} target="_blank" rel="noopener noreferrer" className={btn}><FileText size={15} /> 中文 PDF</a>
          <button type="button" onClick={() => setConfirm('send')} disabled={!canSend || !clientEmail || busy} className={btn}
            title={!clientEmail ? 'Add a client email first' : 'Email the invoice to the client'}>
            <Mail size={15} /> Send to client
          </button>
          <button type="button" onClick={copyLink} disabled={busy} className={btn} title="Copy the invoice link (for WhatsApp etc.)"><Copy size={15} /> Copy link</button>
          {canReceipt && (
            <span className="inline-flex items-center rounded-lg border border-status-success/30 px-3 py-2" title="Record payment and issue the receipt">
              <IssueReceiptButton invoiceId={id} />
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-4 text-xs">
          {toastEl}
          {canVoid && (
            <button type="button" onClick={() => setConfirm('void')} disabled={busy} className="inline-flex items-center gap-1 text-text-muted hover:text-status-warning disabled:opacity-40"><Ban size={12} /> Void invoice</button>
          )}
          <button type="button" onClick={() => setConfirm('delete')} disabled={busy} className="inline-flex items-center gap-1 text-status-danger/80 hover:text-status-danger disabled:opacity-40"><Trash2 size={12} /> Delete</button>
        </div>
        {dialogs}
      </div>
    )
  }

  return (
    <div className="flex items-center justify-end gap-3">
      {toastEl && <span className="max-w-[200px] truncate">{toastEl}</span>}
      <Link href={`/admin/invoices/${id}`} className="text-xs font-medium text-signal hover:text-signal-light">Open</Link>
      <a href={`/api/invoice/${id}/pdf`} target="_blank" rel="noopener noreferrer" className={btn}>PDF</a>
      {canSend && clientEmail && <button type="button" onClick={() => setConfirm('send')} disabled={busy} className={btn} title={`Email to ${clientEmail}`}>Send</button>}
      <button type="button" onClick={copyLink} disabled={busy} className={btn}>Copy link</button>
      {canReceipt && <IssueReceiptButton invoiceId={id} />}
      <div className="relative" ref={menuRef}>
        <button type="button" onClick={() => setMenuOpen((o) => !o)} className={btn} aria-haspopup="menu" aria-expanded={menuOpen}>More <ChevronDown size={12} /></button>
        {menuOpen && (
          <div role="menu" className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-lg border border-border bg-bg-surface py-1 shadow-lg">
            {canVoid && <button type="button" role="menuitem" className={item} onClick={() => setConfirm('void')}><Ban size={14} /> Void invoice</button>}
            <button type="button" role="menuitem" className={`${item} text-status-danger`} onClick={() => setConfirm('delete')}><Trash2 size={14} /> Delete</button>
          </div>
        )}
      </div>
      {dialogs}
    </div>
  )
}

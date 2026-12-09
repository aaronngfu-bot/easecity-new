'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { invoiceLink, sendInvoice } from '@/actions/invoices'
import { DeleteDocButton } from '@/components/admin/DocActions'
import { IssueReceiptButton } from '@/components/admin/IssueReceiptButton'

/** Per-row invoice actions: edit, PDF, email, copy link, receipt, delete. */
export function InvoiceRowActions({
  id,
  status,
  clientEmail,
  hasReceipt,
}: {
  id: string
  status: string
  clientEmail: string | null
  hasReceipt: boolean
}) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)

  const run = (fn: () => Promise<{ url?: string }>, okMsg: string) =>
    startTransition(async () => {
      try {
        const res = await fn()
        if (res.url) await navigator.clipboard.writeText(res.url).catch(() => {})
        setMessage(okMsg)
      } catch (e) {
        setMessage(e instanceof Error ? e.message : 'Failed')
      }
      setTimeout(() => setMessage(null), 4000)
    })

  return (
    <div className="flex items-center justify-end gap-3 text-xs">
      {message && <span className="max-w-[180px] truncate text-text-muted" title={message}>{message}</span>}
      <Link href={`/admin/invoices/${id}`} className="text-signal transition-colors hover:text-signal-light">Edit</Link>
      <a href={`/api/invoice/${id}/pdf`} target="_blank" rel="noopener noreferrer" className="text-signal transition-colors hover:text-signal-light">PDF</a>
      {status !== 'void' && clientEmail && (
        <button type="button" disabled={pending} onClick={() => run(() => sendInvoice(id), 'Sent — link copied')} className="text-text-secondary transition-colors hover:text-signal disabled:opacity-40">
          Send
        </button>
      )}
      <button type="button" disabled={pending} onClick={() => run(() => invoiceLink(id), 'Link copied')} className="text-text-secondary transition-colors hover:text-signal disabled:opacity-40">
        Link
      </button>
      {status !== 'paid' && !hasReceipt && <IssueReceiptButton invoiceId={id} />}
      <DeleteDocButton kind="invoice" id={id} />
    </div>
  )
}

'use client'

import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Ban, Copy, FileText, Mail, RotateCcw, Send, Trash2 } from 'lucide-react'
import { deleteInvoice, invoiceLink, markInvoiceSent, restoreInvoice, sendInvoice, voidInvoice } from '@/actions/invoices'
import { SentChannelPicker } from '@/components/admin/SentChannelPicker'
import { DocActionBar, type DocAction } from '@/components/admin/DocActionBar'
import { IssueReceiptButton } from '@/components/admin/IssueReceiptButton'
import { useAdminT } from '@/components/admin/useAdminT'

/** Invoice actions with plain-language confirmations (see DocActionBar). */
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
  const { t } = useAdminT()
  const c = t.confirm
  const ti = t.invoiceStatus
  const channel = useRef('message')
  const canSend = status !== 'void' && status !== 'paid'
  const canReceipt = !hasReceipt && status !== 'void' && status !== 'paid'
  const canVoid = status !== 'void' && status !== 'paid'
  const ic = variant === 'bar' ? 15 : 14

  const actions: DocAction[] = [
    { key: 'pdf', label: t.common.pdfEn, icon: <FileText size={ic} />, href: `/api/invoice/${id}/pdf`, tier: 'main', inRow: true },
    { key: 'pdfzh', label: t.common.pdfZh, icon: <FileText size={ic} />, href: `/api/invoice/${id}/pdf?lang=zh`, tier: 'main' },
    ...(canSend
      ? [{
          key: 'send', label: variant === 'bar' ? t.common.sendToClient : t.common.send, icon: <Mail size={ic} />, tier: 'main' as const, inRow: !!clientEmail,
          disabled: !clientEmail, title: clientEmail ?? t.common.addEmailFirst,
          confirm: { title: c.sendInvoiceTitle(number), body: c.sendInvoiceBody(clientEmail ?? ''), label: c.sendQuote },
          run: async () => { await sendInvoice(id); router.refresh(); return t.common.sentTo(clientEmail ?? '') },
        }]
      : []),
    {
      key: 'copy', label: t.common.copyLink, icon: <Copy size={ic} />, tier: 'main', inRow: true,
      run: async () => { const { url } = await invoiceLink(id); await navigator.clipboard.writeText(url); return t.common.linkCopied },
    },
    ...(status === 'draft'
      ? [{
          key: 'marksent', label: ti.markSent, icon: <Send size={ic} />, tier: 'main' as const,
          confirm: { title: ti.markSentTitle, body: <SentChannelPicker intro={ti.markSentBody} onChange={(c) => { channel.current = c }} />, label: ti.markSent },
          run: async () => {
            const res = await markInvoiceSent(id, channel.current)
            if (!res.ok) throw new Error(t.quoteStatus.errors[res.error] ?? t.quoteStatus.errors.FAILED)
            router.refresh()
          },
        }]
      : []),
    ...(status === 'void'
      ? [{
          key: 'restore', label: ti.restore, icon: <RotateCcw size={12} />, tier: 'minor' as const,
          confirm: { title: ti.restoreTitle, body: ti.restoreBody, label: ti.restore },
          run: async () => {
            const res = await restoreInvoice(id)
            if (!res.ok) throw new Error(t.quoteStatus.errors[res.error] ?? t.quoteStatus.errors.FAILED)
            router.refresh()
          },
        }]
      : []),
    ...(canVoid
      ? [{
          key: 'void', label: t.invoice.voidInvoice, icon: <Ban size={12} />, tier: 'minor' as const,
          confirm: { title: c.voidInvoiceTitle(number), body: c.voidInvoiceBody, label: c.voidInvoice, danger: true },
          run: async () => { await voidInvoice(id); router.refresh() },
        }]
      : []),
    {
      key: 'delete', label: t.common.delete, icon: <Trash2 size={12} />, tier: 'minor', danger: true,
      confirm: { title: c.deleteTitle(number), body: c.deleteInvoiceBody, label: c.delete, danger: true },
      run: async () => { await deleteInvoice(id); if (variant === 'bar') router.push('/admin/invoices'); else router.refresh() },
    },
  ]

  return (
    <DocActionBar
      actions={actions}
      variant={variant}
      openHref={`/admin/invoices/${id}`}
      extra={canReceipt ? <IssueReceiptButton invoiceId={id} variant={variant} /> : undefined}
    />
  )
}

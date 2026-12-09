'use client'

import { useRouter } from 'next/navigation'
import { CheckCircle2, Copy, ExternalLink, FileSpreadsheet, FileText, Link2Off, Mail, Trash2, XCircle } from 'lucide-react'
import { cancelQuote, deleteQuote, quoteLink, regenerateQuoteLink, sendQuote } from '@/actions/quotes'
import { createInvoiceFrom } from '@/actions/invoices'
import { DocActionBar, type DocAction } from '@/components/admin/DocActionBar'
import { IssueReceiptButton } from '@/components/admin/IssueReceiptButton'
import { useAdminT } from '@/components/admin/useAdminT'

/** Every quote action, with plain-language confirmations (see DocActionBar). */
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
  const { t } = useAdminT()
  const c = t.confirm
  const closed = ['cancelled', 'paid'].includes(status)
  const canSend = !['cancelled', 'converted', 'paid'].includes(status)
  const canCancel = !['paid', 'converted', 'cancelled'].includes(status)
  const canInvoice = !['paid', 'cancelled'].includes(status)
  const ic = variant === 'bar' ? 15 : 14

  const actions: DocAction[] = [
    { key: 'pdf', label: t.common.pdfEn, icon: <FileText size={ic} />, href: `/api/quote/${id}/pdf`, tier: 'main', inRow: true },
    { key: 'pdfzh', label: t.common.pdfZh, icon: <FileText size={ic} />, href: `/api/quote/${id}/pdf?lang=zh`, tier: 'main' },
    ...(canSend
      ? [{
          key: 'send', label: variant === 'bar' ? t.common.sendToClient : t.common.send, icon: <Mail size={ic} />, tier: 'main' as const, inRow: !!clientEmail,
          disabled: !clientEmail, title: clientEmail ? clientEmail : t.common.addEmailFirst,
          confirm: { title: c.sendQuoteTitle(number), body: c.sendQuoteBody(clientEmail ?? ''), label: c.sendQuote },
          run: async () => { await sendQuote(id); router.refresh(); return t.common.sentTo(clientEmail ?? '') },
        }]
      : []),
    {
      key: 'copy', label: t.common.copyLink, icon: <Copy size={ic} />, tier: 'main', inRow: true,
      run: async () => { const { url } = await quoteLink(id); await navigator.clipboard.writeText(url); return t.common.linkCopied },
    },
    {
      key: 'client', label: t.common.clientView, icon: <ExternalLink size={ic} />, tier: 'main',
      run: async () => { const { url } = await quoteLink(id); window.open(url, '_blank', 'noopener') },
    },
    ...(variant === 'row'
      ? [{
          key: 'status', label: t.quoteStatus.statusMenu, icon: <CheckCircle2 size={12} />, tier: 'main' as const,
          run: async () => { router.push(`/admin/quotes/${id}${['draft', 'sent'].includes(status) ? '?accept=1' : ''}#status`) },
        }]
      : []),
    ...(canInvoice
      ? [{
          key: 'invoice', label: t.quote.createInvoice, icon: <FileSpreadsheet size={ic} />, tier: 'main' as const,
          confirm: { title: c.invoiceTitle(number), body: c.invoiceBody, label: c.invoice },
          run: async () => { const res = await createInvoiceFrom({ quoteId: id }); router.push(`/admin/invoices/${res.id}`) },
        }]
      : []),
    ...(!closed
      ? [{
          key: 'reset', label: t.quote.resetLink, icon: <Link2Off size={12} />, tier: 'minor' as const,
          confirm: { title: c.resetTitle, body: c.resetBody, label: c.reset, danger: true },
          run: async () => { const { url } = await regenerateQuoteLink(id); await navigator.clipboard.writeText(url).catch(() => {}); router.refresh(); return t.common.linkCopied },
        }]
      : []),
    ...(canCancel
      ? [{
          key: 'cancel', label: t.quote.cancelQuote, icon: <XCircle size={12} />, tier: 'minor' as const,
          confirm: { title: c.cancelQuoteTitle(number), body: c.cancelQuoteBody, label: c.cancelQuote, danger: true },
          run: async () => { await cancelQuote(id); router.refresh() },
        }]
      : []),
    {
      key: 'delete', label: t.common.delete, icon: <Trash2 size={12} />, tier: 'minor', danger: true,
      confirm: { title: c.deleteTitle(number), body: c.deleteQuoteBody, label: c.delete, danger: true },
      run: async () => { await deleteQuote(id); if (variant === 'bar') router.push('/admin/quotes'); else router.refresh() },
    },
  ]

  return (
    <DocActionBar
      actions={actions}
      variant={variant}
      openHref={`/admin/quotes/${id}`}
      extra={status === 'confirmed' ? <IssueReceiptButton quoteId={id} variant={variant} /> : undefined}
    />
  )
}

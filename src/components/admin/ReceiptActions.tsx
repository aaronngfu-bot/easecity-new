'use client'

import { useRouter } from 'next/navigation'
import { Ban, Copy, ExternalLink, FileText, Mail, Stamp, Trash2 } from 'lucide-react'
import { deleteReceipt, emailReceipt, receiptLink, voidReceipt } from '@/actions/receipts'
import { DocActionBar, type DocAction } from '@/components/admin/DocActionBar'
import { useAdminT } from '@/components/admin/useAdminT'

/** Receipt actions: PDF (with / without chop), email, link, void, delete. */
export function ReceiptActions({ id, number, status, clientEmail, variant }: {
  id: string
  number: string
  status: string
  clientEmail: string | null
  variant: 'bar' | 'row'
}) {
  const router = useRouter()
  const { t } = useAdminT()
  const c = t.confirm
  const ic = variant === 'bar' ? 15 : 14
  const isVoid = status === 'void'

  const actions: DocAction[] = [
    { key: 'pdf', label: t.common.pdfEn, icon: <FileText size={ic} />, href: `/api/receipt/${id}/pdf`, tier: 'main', inRow: true },
    { key: 'pdfzh', label: t.common.pdfZh, icon: <FileText size={ic} />, href: `/api/receipt/${id}/pdf?lang=zh`, tier: 'main' },
    { key: 'chop', label: t.receipt.pdfChop, icon: <Stamp size={ic} />, href: `/api/receipt/${id}/pdf?chop=1`, tier: 'main' },
    ...(!isVoid
      ? [{
          key: 'email', label: t.receipt.emailClient, icon: <Mail size={ic} />, tier: 'main' as const, inRow: !!clientEmail,
          disabled: !clientEmail, title: clientEmail ?? t.common.addEmailFirst,
          confirm: { title: c.sendReceiptTitle(number), body: c.sendReceiptBody(clientEmail ?? ''), label: c.sendQuote },
          run: async () => { await emailReceipt(id); router.refresh(); return t.common.sentTo(clientEmail ?? '') },
        }]
      : []),
    {
      key: 'copy', label: t.common.copyLink, icon: <Copy size={ic} />, tier: 'main', inRow: true,
      run: async () => { const { url } = await receiptLink(id); await navigator.clipboard.writeText(url); return t.common.linkCopied },
    },
    {
      key: 'client', label: t.common.clientView, icon: <ExternalLink size={ic} />, tier: 'main',
      run: async () => { const { url } = await receiptLink(id); window.open(url, '_blank', 'noopener') },
    },
    ...(!isVoid
      ? [{
          key: 'void', label: t.receipt.voidReceipt, icon: <Ban size={12} />, tier: 'minor' as const,
          confirm: { title: c.voidReceiptTitle(number), body: c.voidReceiptBody, label: c.voidReceipt, danger: true },
          run: async () => { await voidReceipt(id); router.refresh() },
        }]
      : []),
    {
      key: 'delete', label: t.common.delete, icon: <Trash2 size={12} />, tier: 'minor', danger: true,
      confirm: { title: c.deleteTitle(number), body: c.deleteReceiptBody, label: c.delete, danger: true },
      run: async () => { await deleteReceipt(id); if (variant === 'bar') router.push('/admin/receipts'); else router.refresh() },
    },
  ]

  return <DocActionBar actions={actions} variant={variant} openHref={`/admin/receipts/${id}`} />
}

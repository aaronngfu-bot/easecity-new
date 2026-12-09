'use client'

import { useRouter } from 'next/navigation'
import { FileSpreadsheet, Trash2 } from 'lucide-react'
import { deleteOrder } from '@/actions/orders'
import { createInvoiceFrom } from '@/actions/invoices'
import { DocActionBar, type DocAction } from '@/components/admin/DocActionBar'
import { IssueReceiptButton } from '@/components/admin/IssueReceiptButton'
import { useAdminT } from '@/components/admin/useAdminT'

/** Order actions: raise an invoice, issue a receipt, delete. */
export function OrderActions({ id, label, status, hasReceipt, variant }: {
  id: string
  label: string
  status: string
  hasReceipt: boolean
  variant: 'bar' | 'row'
}) {
  const router = useRouter()
  const { t } = useAdminT()
  const c = t.confirm
  const ic = variant === 'bar' ? 15 : 14
  const closed = ['cancelled', 'refunded'].includes(status)

  const actions: DocAction[] = [
    ...(!closed
      ? [{
          key: 'invoice', label: t.quote.createInvoice, icon: <FileSpreadsheet size={ic} />, tier: 'main' as const, inRow: true,
          confirm: { title: c.invoiceTitle(label), body: c.invoiceBody, label: c.invoice },
          run: async () => { const res = await createInvoiceFrom({ orderId: id }); router.push(`/admin/invoices/${res.id}`) },
        }]
      : []),
    {
      key: 'delete', label: t.common.delete, icon: <Trash2 size={12} />, tier: 'minor', danger: true,
      confirm: { title: c.deleteTitle(label), body: c.deleteOrderBody, label: c.delete, danger: true },
      run: async () => { await deleteOrder(id); if (variant === 'bar') router.push('/admin/orders'); else router.refresh() },
    },
  ]

  return (
    <DocActionBar
      actions={actions}
      variant={variant}
      openHref={`/admin/orders/${id}`}
      extra={!hasReceipt && !closed && status !== 'paid' && status !== 'completed' ? <IssueReceiptButton orderId={id} variant={variant} /> : undefined}
    />
  )
}

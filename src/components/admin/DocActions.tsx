'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createInvoiceFrom, deleteInvoice } from '@/actions/invoices'
import { deleteQuote } from '@/actions/quotes'
import { deleteReceipt } from '@/actions/receipts'
import { deleteOrder } from '@/actions/orders'

type DocKind = 'quote' | 'invoice' | 'receipt' | 'order'

const DELETE: Record<DocKind, (id: string) => Promise<unknown>> = {
  quote: deleteQuote,
  invoice: deleteInvoice,
  receipt: deleteReceipt,
  order: deleteOrder,
}

const NAMES: Record<DocKind, string> = {
  quote: 'quotation 報價單',
  invoice: 'invoice 發票',
  receipt: 'receipt 收據',
  order: 'order 訂單',
}

/** Permanent delete behind a browser confirm. `redirectTo` for detail pages. */
export function DeleteDocButton({
  kind,
  id,
  label,
  redirectTo,
  className,
}: {
  kind: DocKind
  id: string
  label?: string // shown in the confirm, e.g. the document number
  redirectTo?: string
  className?: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const run = () => {
    const what = label ? `${NAMES[kind]} ${label}` : NAMES[kind]
    if (!window.confirm(`Delete ${what}? This cannot be undone.\n確定刪除？刪除後無法復原。`)) return
    startTransition(async () => {
      try {
        await DELETE[kind](id)
        if (redirectTo) router.push(redirectTo)
        else router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Delete failed')
        setTimeout(() => setError(null), 4000)
      }
    })
  }

  return (
    <button
      type="button"
      onClick={run}
      disabled={pending}
      title={error ?? undefined}
      className={className ?? 'text-xs text-status-danger/80 transition-colors hover:text-status-danger disabled:opacity-40'}
    >
      {error ? 'Failed' : pending ? 'Deleting…' : 'Delete'}
    </button>
  )
}

/** Creates an invoice pre-filled from a quote or order and opens it. */
export function CreateInvoiceButton({
  quoteId,
  orderId,
  className,
  children,
}: {
  quoteId?: string
  orderId?: string
  className?: string
  children?: React.ReactNode
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const run = () =>
    startTransition(async () => {
      try {
        const res = await createInvoiceFrom({ quoteId, orderId })
        router.push(`/admin/invoices/${res.id}`)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed')
        setTimeout(() => setError(null), 4000)
      }
    })

  return (
    <button
      type="button"
      onClick={run}
      disabled={pending}
      title={error ?? undefined}
      className={className ?? 'text-xs text-text-secondary transition-colors hover:text-signal disabled:opacity-40'}
    >
      {error ? 'Failed' : pending ? 'Creating…' : children ?? 'Invoice'}
    </button>
  )
}

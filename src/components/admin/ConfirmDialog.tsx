'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useAdminT } from '@/components/admin/useAdminT'

/** Modal confirmation for actions that email a client, revoke a link or
 *  change status — states exactly what will happen before it does. */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger,
  pending,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  body: React.ReactNode
  confirmLabel: string
  danger?: boolean
  pending?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useAdminT()
  const confirmRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    confirmRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center whitespace-normal bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-border bg-bg-surface p-5 text-left shadow-xl" onClick={(e) => e.stopPropagation()}>
        <p id="confirm-title" className="font-display text-lg font-semibold text-text-primary">{title}</p>
        <div className="mt-2 text-sm leading-relaxed text-text-secondary">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm text-text-secondary transition-colors hover:text-text-primary">
            {t.common.back}
          </button>
          <button
            ref={confirmRef}
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-opacity disabled:opacity-40 ${danger ? 'bg-status-danger text-white' : 'bg-signal text-bg-base'}`}
          >
            {pending ? t.common.working : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

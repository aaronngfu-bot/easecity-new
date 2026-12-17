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
  form,
  wide,
}: {
  /** Body holds fields: wider, and a backdrop click does not discard them. */
  form?: boolean
  /** Wider still, for forms with rows of fields. */
  wide?: boolean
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
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // Focus once on open: callers pass inline onClose, and refocusing on every
  // render would steal focus from fields inside the body.
  useEffect(() => {
    if (!open) return
    const field = confirmRef.current?.closest('[role=dialog]')?.querySelector<HTMLElement>('[data-autofocus]')
    ;(field ?? confirmRef.current)?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open || typeof document === 'undefined') return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center whitespace-normal bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onClick={form ? undefined : onClose}>
      <div className={`max-h-[90vh] w-full overflow-y-auto rounded-xl border border-border bg-bg-surface p-5 text-left shadow-xl ${wide ? 'max-w-2xl' : form ? 'max-w-lg' : 'max-w-md'}`} onClick={(e) => e.stopPropagation()}>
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

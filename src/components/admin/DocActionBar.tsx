'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { useAdminT } from '@/components/admin/useAdminT'

export interface DocAction {
  key: string
  label: string
  icon?: React.ReactNode
  /** Runs the action; return a message to show, or nothing. */
  run?: () => Promise<string | void>
  href?: string // plain link (PDF etc.) instead of run
  confirm?: { title: string; body: React.ReactNode; label: string; danger?: boolean }
  /** 'main' = toolbar button; 'minor' = small text action / "More" menu. */
  tier: 'main' | 'minor'
  /** Also shown inline in the list row (otherwise under "More"). */
  inRow?: boolean
  disabled?: boolean
  title?: string
  danger?: boolean
}

/**
 * Action toolbar shared by quotes, invoices, orders and receipts. `bar` =
 * detail page (main buttons + minor text actions); `row` = list row (inline
 * actions + "More" menu). Confirmations say exactly what will happen.
 */
export function DocActionBar({
  actions,
  variant,
  openHref,
  extra,
}: {
  actions: DocAction[]
  variant: 'bar' | 'row'
  openHref?: string
  extra?: React.ReactNode // e.g. the issue-receipt dialog button
}) {
  const { t } = useAdminT()
  const [busy, startTransition] = useTransition()
  const [confirming, setConfirming] = useState<DocAction | null>(null)
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [menuOpen])

  const execute = (a: DocAction) =>
    startTransition(async () => {
      try {
        const msg = await a.run?.()
        if (msg) setToast({ ok: true, text: msg })
      } catch (e) {
        setToast({ ok: false, text: e instanceof Error ? e.message : t.common.failed })
      }
      setConfirming(null)
      setMenuOpen(false)
      setTimeout(() => setToast(null), 5000)
    })
  const trigger = (a: DocAction) => (a.confirm ? setConfirming(a) : execute(a))

  const mainBtn =
    'inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary transition-colors hover:border-signal/50 hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
  const minorBtn = (a: DocAction) =>
    `inline-flex items-center gap-1 text-xs transition-colors disabled:opacity-40 ${a.danger ? 'text-status-danger/80 hover:text-status-danger' : 'text-text-muted hover:text-status-warning'}`
  const rowBtn = 'inline-flex items-center gap-1 text-xs text-text-secondary transition-colors hover:text-signal disabled:cursor-not-allowed disabled:opacity-40'
  const menuItem = (a: DocAction) =>
    `flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-bg-void disabled:opacity-40 ${a.danger ? 'text-status-danger' : 'text-text-primary'}`

  const render = (a: DocAction, cls: string) =>
    a.href ? (
      <a key={a.key} href={a.href} target="_blank" rel="noopener noreferrer" className={cls} title={a.title}>{a.icon}{a.label}</a>
    ) : (
      <button key={a.key} type="button" onClick={() => trigger(a)} disabled={busy || a.disabled} className={cls} title={a.title}>{a.icon}{a.label}</button>
    )

  const toastEl = toast && (
    <span role="status" className={`text-xs ${toast.ok ? 'text-status-success' : 'text-status-danger'}`}>{toast.text}</span>
  )
  const dialog = confirming?.confirm && (
    <ConfirmDialog
      open
      title={confirming.confirm.title}
      body={confirming.confirm.body}
      confirmLabel={confirming.confirm.label}
      danger={confirming.confirm.danger}
      pending={busy}
      onConfirm={() => execute(confirming)}
      onClose={() => setConfirming(null)}
    />
  )

  if (variant === 'bar') {
    const main = actions.filter((a) => a.tier === 'main')
    const minor = actions.filter((a) => a.tier === 'minor')
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-end gap-2">
          {main.map((a) => render(a, mainBtn))}
          {extra}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-4">
          {toastEl}
          {minor.map((a) => render(a, minorBtn(a)))}
        </div>
        {dialog}
      </div>
    )
  }

  const inline = actions.filter((a) => a.inRow)
  const menu = actions.filter((a) => !a.inRow && !a.href)
  return (
    <div className="flex items-center justify-end gap-3">
      {toastEl && <span className="max-w-[200px] truncate">{toastEl}</span>}
      {openHref && <Link href={openHref} className="text-xs font-medium text-signal hover:text-signal-light">{t.common.open}</Link>}
      {inline.map((a) => render({ ...a, icon: undefined }, rowBtn))}
      {extra}
      {menu.length > 0 && (
        <div className="relative" ref={menuRef}>
          <button type="button" onClick={() => setMenuOpen((o) => !o)} className={rowBtn} aria-haspopup="menu" aria-expanded={menuOpen}>
            {t.common.more} <ChevronDown size={12} />
          </button>
          {menuOpen && (
            <div role="menu" className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-lg border border-border bg-bg-surface py-1 shadow-lg">
              {menu.map((a) => (
                <button key={a.key} type="button" role="menuitem" disabled={busy || a.disabled} className={menuItem(a)} onClick={() => trigger(a)}>
                  {a.icon}{a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {dialog}
    </div>
  )
}

'use client'

import { useState } from 'react'
import { Check, Copy, Eye, EyeOff } from 'lucide-react'
import { useAdminT } from '@/components/admin/useAdminT'
import { passwordProblem } from '@/lib/password-policy'
import type { AdminStrings } from '@/lib/admin-i18n'

export const inputCls =
  'w-full rounded-md border border-border bg-bg-void px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/60 transition-[border-color,box-shadow] duration-200 ease-out focus:border-signal/50 focus:outline-none focus:ring-1 focus:ring-signal/30'
export const labelCls = 'mb-1 block text-xs text-text-muted'
export const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-signal px-4 py-2 text-sm font-semibold text-[#03100f] transition-[background-color,transform] duration-150 ease-out hover:bg-signal-light active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40'
export const secondaryBtn =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-border px-3 py-2 text-sm text-text-secondary transition-colors hover:border-signal/40 hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40'

/** Translated message for a result error code. */
export function errorText(t: AdminStrings['users'], code: string): string {
  return t.errors[code] ?? t.errors.FAILED
}

/** Client-side check matching the server rule; null when fine. */
export function passwordError(t: AdminStrings['users'], pw: string, confirm?: string): string | null {
  const problem = passwordProblem(pw)
  if (problem) return t.errors[`PASSWORD_${problem.toUpperCase()}`]
  if (confirm !== undefined && pw !== confirm) return t.mismatch
  return null
}

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete = 'new-password',
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  autoComplete?: string
}) {
  const { t } = useAdminT()
  const [shown, setShown] = useState(false)
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          maxLength={100}
          className={`${inputCls} pr-10 font-mono`}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? t.users.hide : t.users.show}
          title={shown ? t.users.hide : t.users.show}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-text-muted transition-colors hover:text-text-primary"
        >
          {shown ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
    </div>
  )
}

/** A generated password, shown once with a copy button. */
export function OneTimePassword({ password }: { password: string }) {
  const { t } = useAdminT()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(password)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="space-y-2 rounded-md border border-status-warning/30 bg-status-warning/5 p-3">
      <p className="text-xs font-medium text-text-primary">{t.users.passwordShownTitle}</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 select-all rounded border border-border bg-bg-void px-3 py-2 font-mono text-sm tracking-[0.06em] text-text-primary">{password}</code>
        <button type="button" onClick={copy} className={secondaryBtn}>
          {copied ? <Check size={14} className="text-status-success" /> : <Copy size={14} />}
          {copied ? t.users.copied : t.users.copy}
        </button>
      </div>
      <p className="text-[11px] leading-relaxed text-text-muted">{t.users.passwordOnce}</p>
    </div>
  )
}

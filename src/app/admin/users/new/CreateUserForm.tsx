'use client'

import { useState, useTransition } from 'react'
import { createUser } from '@/actions/users'
import { useAdminT } from '@/components/admin/useAdminT'
import { EMAIL_RE } from '@/lib/line-items'
import { OneTimePassword, PasswordInput, errorText, inputCls, labelCls, passwordError, primaryBtn, secondaryBtn } from '../password-ui'

const ROLES = ['MEMBER', 'ADMIN', 'SUPER_ADMIN'] as const

export function CreateUserForm({ actorIsSuper }: { actorIsSuper: boolean }) {
  const { t } = useAdminT()
  const tu = t.users
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<string>('MEMBER')
  const [mode, setMode] = useState<'generate' | 'type'>('generate')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<{ id: string; password: string | null } | null>(null)
  const [pending, start] = useTransition()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError(tu.errors.NAME_REQUIRED)
    if (!EMAIL_RE.test(email.trim())) return setError(tu.errors.INVALID_EMAIL)
    if (mode === 'type') {
      const problem = passwordError(tu, password, confirm)
      if (problem) return setError(problem)
    }
    setError(null)
    start(async () => {
      const res = await createUser({ name, email, role, password: mode === 'type' ? password : undefined })
      if (!res.ok) return setError(errorText(tu, res.error))
      setCreated({ id: res.id, password: res.password })
    })
  }

  if (created) {
    return (
      <div className="space-y-4 rounded-lg border border-border bg-bg-surface p-6">
        <p className="font-display text-sm font-semibold text-text-primary">{tu.createdTitle}</p>
        <p className="text-sm text-text-secondary">{name} · {email.trim().toLowerCase()}</p>
        {created.password && <OneTimePassword password={created.password} />}
        {/* Plain links: a full load, so the list includes the new account
            (a router refresh here would remount and drop the password). */}
        <div className="flex gap-2">
          <a href={`/admin/users/${created.id}`} className={primaryBtn}>{t.common.view}</a>
          <a href="/admin/users" className={secondaryBtn}>{tu.back}</a>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-border bg-bg-surface p-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="nu-name" className={labelCls}>{tu.name}</label>
          <input id="nu-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" className={inputCls} />
        </div>
        <div>
          <label htmlFor="nu-email" className={labelCls}>{t.common.email}</label>
          <input id="nu-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} autoComplete="off" className={inputCls} />
        </div>
      </div>

      <div>
        <label htmlFor="nu-role" className={labelCls}>{tu.role}</label>
        <select id="nu-role" value={role} onChange={(e) => setRole(e.target.value)} className={inputCls}>
          {ROLES.filter((r) => r !== 'SUPER_ADMIN' || actorIsSuper).map((r) => <option key={r} value={r}>{tu.roles[r]}</option>)}
        </select>
        <p className="mt-1 text-[11px] text-text-muted">{tu.roleHints[role]}</p>
      </div>

      <fieldset className="space-y-3">
        <legend className={labelCls}>{tu.passwordMode}</legend>
        <div className="flex flex-wrap gap-4 text-sm text-text-secondary">
          {(['generate', 'type'] as const).map((m) => (
            <label key={m} className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="pw-mode" checked={mode === m} onChange={() => setMode(m)} className="accent-[var(--signal)]" />
              {m === 'generate' ? tu.passwordGenerate : tu.passwordType}
            </label>
          ))}
        </div>
        {mode === 'type' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <PasswordInput id="nu-pw" label={tu.newPassword} value={password} onChange={setPassword} />
            <PasswordInput id="nu-pw2" label={tu.confirmPassword} value={confirm} onChange={setConfirm} />
            <p className="text-[11px] text-text-muted sm:col-span-2">{tu.pwRule}</p>
          </div>
        )}
      </fieldset>

      {error && <p role="alert" className="text-xs text-status-danger">{error}</p>}
      <button type="submit" disabled={pending} className={primaryBtn}>{pending ? tu.creating : tu.create}</button>
    </form>
  )
}

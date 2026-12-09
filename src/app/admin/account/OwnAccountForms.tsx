'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { changeOwnPassword, signOutMyOtherSessions } from '@/actions/users'
import { useAdminT } from '@/components/admin/useAdminT'
import { PasswordInput, errorText, passwordError, primaryBtn, secondaryBtn } from '../users/password-ui'

const card = 'space-y-4 rounded-lg border border-border bg-bg-surface p-6'

/** Every session was just ended, this one included: sign this browser
 *  straight back in with the password the admin just typed. */
async function signBackIn(email: string, password: string, router: ReturnType<typeof useRouter>) {
  const res = await signIn('credentials', { email, password, redirect: false })
  if (!res || res.error) router.push('/login?callbackUrl=/admin/account')
}

export function ChangeOwnPassword({ hasPassword }: { hasPassword: boolean }) {
  const { t } = useAdminT()
  const tu = t.users
  const router = useRouter()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (hasPassword && !current) return setMessage({ ok: false, text: tu.errors.WRONG_PASSWORD })
    const problem = passwordError(tu, next, confirm)
    if (problem) return setMessage({ ok: false, text: problem })
    setMessage(null)
    start(async () => {
      const res = await changeOwnPassword({ current, next })
      if (!res.ok) return setMessage({ ok: false, text: errorText(tu, res.error) })
      await signBackIn(res.email, next, router)
      setCurrent('')
      setNext('')
      setConfirm('')
      setMessage({ ok: true, text: tu.passwordChanged })
    })
  }

  return (
    <form onSubmit={submit} className={card} noValidate>
      <h2 className="font-display text-sm font-semibold text-text-primary">{tu.changePassword}</h2>
      {hasPassword && <PasswordInput id="own-current" label={tu.currentPassword} value={current} onChange={setCurrent} autoComplete="current-password" />}
      <PasswordInput id="own-next" label={tu.newPassword} value={next} onChange={setNext} />
      <PasswordInput id="own-confirm" label={tu.confirmPassword} value={confirm} onChange={setConfirm} />
      <p className="text-[11px] text-text-muted">{tu.pwRule}</p>
      {message && <p role="status" className={`text-xs ${message.ok ? 'text-status-success' : 'text-status-danger'}`}>{message.text}</p>}
      <button type="submit" disabled={pending} className={primaryBtn}>{pending ? t.common.saving : tu.changePassword}</button>
    </form>
  )
}

export function SignOutOtherDevices() {
  const { t } = useAdminT()
  const tu = t.users
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!password) return setMessage({ ok: false, text: tu.errors.WRONG_PASSWORD })
    start(async () => {
      const res = await signOutMyOtherSessions({ password })
      if (!res.ok) return setMessage({ ok: false, text: errorText(tu, res.error) })
      await signBackIn(res.email, password, router)
      setPassword('')
      setMessage({ ok: true, text: tu.signedOutOthers })
    })
  }

  return (
    <form onSubmit={submit} className={card} noValidate>
      <div className="space-y-1">
        <h2 className="font-display text-sm font-semibold text-text-primary">{tu.signOutOthers}</h2>
        <p className="text-xs leading-relaxed text-text-muted">{tu.signOutOthersHint}</p>
      </div>
      <PasswordInput id="own-signout" label={tu.currentPassword} value={password} onChange={setPassword} autoComplete="current-password" />
      {message && <p role="status" className={`text-xs ${message.ok ? 'text-status-success' : 'text-status-danger'}`}>{message.text}</p>}
      <button type="submit" disabled={pending} className={secondaryBtn}>{tu.signOutOthers}</button>
    </form>
  )
}

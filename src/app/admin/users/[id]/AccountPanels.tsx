'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { KeyRound, LogOut, Pencil, Trash2, Wand2 } from 'lucide-react'
import { deleteUser, resetUserPassword, signOutEverywhere, updateUserProfile } from '@/actions/users'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { useAdminT } from '@/components/admin/useAdminT'
import { EMAIL_RE } from '@/lib/line-items'
import { OneTimePassword, PasswordInput, errorText, inputCls, labelCls, passwordError, primaryBtn, secondaryBtn } from '../password-ui'

const card = 'space-y-4 rounded-lg border border-border bg-bg-surface p-6'
const heading = 'font-display text-sm font-semibold text-text-primary'

/** Name and email, read-only until "Edit". */
export function ProfileCard({
  userId,
  name,
  email,
  canEdit,
  rows,
}: {
  userId: string
  name: string | null
  email: string
  canEdit: boolean
  rows: { label: string; value: React.ReactNode }[]
}) {
  const { t } = useAdminT()
  const tu = t.users
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ name: name ?? '', email })
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.name.trim()) return setError(tu.errors.NAME_REQUIRED)
    if (!EMAIL_RE.test(draft.email.trim())) return setError(tu.errors.INVALID_EMAIL)
    setError(null)
    start(async () => {
      const res = await updateUserProfile(userId, draft)
      if (!res.ok) return setError(errorText(tu, res.error))
      setEditing(false)
      router.refresh()
    })
  }

  return (
    <div className="rounded-lg border border-border bg-bg-surface p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className={heading}>{tu.profile}</h2>
        {canEdit && !editing && (
          <button type="button" onClick={() => { setDraft({ name: name ?? '', email }); setEditing(true) }} className="inline-flex items-center gap-1 text-xs text-text-muted transition-colors hover:text-signal">
            <Pencil size={12} aria-hidden /> {tu.edit}
          </button>
        )}
      </div>
      {editing ? (
        <form onSubmit={save} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pf-name" className={labelCls}>{tu.name}</label>
              <input id="pf-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={100} className={inputCls} />
            </div>
            <div>
              <label htmlFor="pf-email" className={labelCls}>{t.common.email}</label>
              <input id="pf-email" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} maxLength={255} className={inputCls} />
              {draft.email.trim().toLowerCase() !== email && <p className="mt-1 text-[11px] text-status-warning">{tu.emailChangeHint}</p>}
            </div>
          </div>
          {error && <p role="alert" className="text-xs text-status-danger">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className={primaryBtn}>{pending ? t.common.saving : tu.save}</button>
            <button type="button" onClick={() => { setEditing(false); setError(null) }} className={secondaryBtn}>{tu.cancel}</button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.label}>
              <p className="mb-1 text-xs text-text-muted">{r.label}</p>
              <div className="text-sm text-text-primary">{r.value}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Set / generate a password for someone else, or sign them out everywhere. */
export function PasswordPanel({ userId, displayName, hasPassword: initialHasPassword }: { userId: string; displayName: string; hasPassword: boolean }) {
  const { t } = useAdminT()
  const tu = t.users
  // No router.refresh() here: it remounts the page and the one-time password would vanish.
  const [hasPassword, setHasPassword] = useState(initialHasPassword)
  const [typing, setTyping] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [confirming, setConfirming] = useState<'type' | 'generate' | 'signout' | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const askTyped = () => {
    const problem = passwordError(tu, password, confirm)
    if (problem) return setMessage({ ok: false, text: problem })
    setMessage(null)
    setConfirming('type')
  }

  const run = () =>
    start(async () => {
      const kind = confirming
      if (kind === 'signout') {
        const res = await signOutEverywhere(userId)
        setMessage(res.ok ? { ok: true, text: tu.signOutDone } : { ok: false, text: errorText(tu, res.error) })
      } else {
        const res = await resetUserPassword(userId, kind === 'type' ? password : undefined)
        if (!res.ok) setMessage({ ok: false, text: errorText(tu, res.error) })
        else {
          setShown(res.password)
          setHasPassword(true)
          setMessage({ ok: true, text: tu.passwordSet })
          setTyping(false)
          setPassword('')
          setConfirm('')
        }
      }
      setConfirming(null)
    })

  return (
    <div className={card}>
      <div className="space-y-1">
        <h2 className={heading}>{tu.passwordTitle}</h2>
        <p className="flex items-center gap-1.5 text-xs text-text-muted">
          <KeyRound size={12} aria-hidden /> {hasPassword ? tu.hasPassword : tu.noPassword}
        </p>
      </div>

      {shown && <OneTimePassword password={shown} />}

      {typing ? (
        <div className="space-y-3">
          <PasswordInput id="rp-pw" label={tu.newPassword} value={password} onChange={setPassword} />
          <PasswordInput id="rp-pw2" label={tu.confirmPassword} value={confirm} onChange={setConfirm} />
          <p className="text-[11px] text-text-muted">{tu.pwRule}</p>
          <div className="flex gap-2">
            <button type="button" onClick={askTyped} disabled={pending} className={primaryBtn}>{tu.setPassword}</button>
            <button type="button" onClick={() => { setTyping(false); setMessage(null) }} className={secondaryBtn}>{tu.cancel}</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setConfirming('generate')} disabled={pending} className={secondaryBtn}>
            <Wand2 size={14} aria-hidden /> {tu.generateAndSet}
          </button>
          <button type="button" onClick={() => { setShown(null); setMessage(null); setTyping(true) }} disabled={pending} className={secondaryBtn}>
            <KeyRound size={14} aria-hidden /> {tu.setPassword}
          </button>
        </div>
      )}

      <div className="space-y-2 border-t border-border pt-4">
        <button type="button" onClick={() => setConfirming('signout')} disabled={pending} className={secondaryBtn}>
          <LogOut size={14} aria-hidden /> {tu.signOutAll}
        </button>
        <p className="text-[11px] leading-relaxed text-text-muted">{tu.signOutAllHint}</p>
      </div>

      {message && <p role="status" className={`text-xs ${message.ok ? 'text-status-success' : 'text-status-danger'}`}>{message.text}</p>}

      <ConfirmDialog
        open={!!confirming}
        title={confirming === 'signout' ? tu.signOutTitle(displayName) : tu.resetTitle(displayName)}
        body={confirming === 'signout' ? tu.signOutAllHint : confirming === 'generate' ? tu.resetGenerateBody : tu.resetBody}
        confirmLabel={confirming === 'signout' ? tu.signOutAll : confirming === 'generate' ? tu.generateAndSet : tu.setPassword}
        danger={confirming !== 'signout'}
        pending={pending}
        onConfirm={run}
        onClose={() => setConfirming(null)}
      />
    </div>
  )
}

export function DeleteUserPanel({
  userId,
  displayName,
  blockedReason,
}: {
  userId: string
  displayName: string
  blockedReason: string | null
}) {
  const { t } = useAdminT()
  const tu = t.users
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const run = () =>
    start(async () => {
      const res = await deleteUser(userId)
      if (!res.ok) {
        setError(errorText(tu, res.error))
        setConfirming(false)
        return
      }
      router.push('/admin/users')
      router.refresh()
    })

  return (
    <div className="space-y-3 rounded-lg border border-status-danger/25 bg-bg-surface p-6">
      <h2 className={heading}>{tu.dangerTitle}</h2>
      <p className="text-xs leading-relaxed text-text-muted">{blockedReason ?? tu.deleteHint}</p>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={!!blockedReason || pending}
        className="inline-flex items-center gap-1.5 rounded-md border border-status-danger/40 px-3 py-2 text-sm text-status-danger transition-colors hover:bg-status-danger/10 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Trash2 size={14} aria-hidden /> {tu.deleteBtn}
      </button>
      {error && <p role="alert" className="text-xs text-status-danger">{error}</p>}
      <ConfirmDialog
        open={confirming}
        title={tu.deleteTitle(displayName)}
        body={tu.deleteBody}
        confirmLabel={tu.deleteBtn}
        danger
        pending={pending}
        onConfirm={run}
        onClose={() => setConfirming(false)}
      />
    </div>
  )
}

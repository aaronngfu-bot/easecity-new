'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useAdminT } from '@/components/admin/useAdminT'

const ROLES = ['MEMBER', 'ADMIN', 'SUPER_ADMIN'] as const
const STATUSES = ['ACTIVE', 'SUSPENDED'] as const

export function UserRoleForm({
  userId,
  currentRole,
  currentStatus,
  actorRole,
  isSelf,
}: {
  userId: string
  currentRole: string
  currentStatus: string
  actorRole: string
  isSelf: boolean
}) {
  const router = useRouter()
  const { t } = useAdminT()
  const tu = t.users
  const [role, setRole] = useState(currentRole)
  const [status, setStatus] = useState(currentStatus)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const actorIsSuper = actorRole === 'SUPER_ADMIN'
  const targetIsSuper = currentRole === 'SUPER_ADMIN'
  const canEdit = !isSelf && (actorIsSuper || !targetIsSuper)

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, status }),
      })
      const data = await res.json()
      if (data.success) {
        setMessage({ ok: true, text: tu.saved })
        router.refresh()
      } else {
        setMessage({ ok: false, text: data.error?.message || tu.saveFailed })
      }
    } catch {
      setMessage({ ok: false, text: tu.saveFailed })
    } finally {
      setSaving(false)
    }
  }

  const selectClass = cn(
    'w-full rounded-md border bg-bg-void px-3 py-2 text-sm text-text-primary',
    'border-border focus:border-signal/50 focus:outline-none focus:ring-1 focus:ring-signal/30',
    'transition-[border-color,box-shadow] duration-200 ease-out'
  )

  return (
    <div className="space-y-4 rounded-lg border border-border bg-bg-surface p-6">
      <h2 className="font-display text-sm font-semibold text-text-primary">{tu.manage}</h2>

      {!canEdit ? (
        <>
          <p className="rounded-md border border-border bg-bg-void px-3 py-2 text-xs leading-relaxed text-text-muted">
            {isSelf ? tu.selfNote : tu.superOnly}
          </p>
          <div>
            <p className="mb-1 text-xs text-text-muted">{tu.role}</p>
            <p className="text-sm text-text-primary">{tu.roles[currentRole] ?? currentRole}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-text-muted">{tu.status}</p>
            <p className="text-sm text-text-primary">{tu.statuses[currentStatus] ?? currentStatus}</p>
          </div>
        </>
      ) : (
        <>
          <div>
            <label htmlFor="user-role" className="mb-1 block text-xs text-text-muted">{tu.role}</label>
            <select id="user-role" value={role} onChange={(e) => setRole(e.target.value)} className={selectClass}>
              {ROLES.filter((r) => r !== 'SUPER_ADMIN' || actorIsSuper).map((r) => (
                <option key={r} value={r}>{tu.roles[r]}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-text-muted">{tu.roleHints[role]}</p>
          </div>

          <div>
            <label htmlFor="user-status" className="mb-1 block text-xs text-text-muted">{tu.status}</label>
            <select id="user-status" value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{tu.statuses[s]}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-text-muted">{tu.statusHints[status]}</p>
          </div>

          {message && (
            <p role="status" className={`text-xs ${message.ok ? 'text-status-success' : 'text-status-danger'}`}>{message.text}</p>
          )}

          <button
            onClick={handleSave}
            disabled={saving || (role === currentRole && status === currentStatus)}
            className={cn(
              'w-full rounded-md px-4 py-2.5 text-sm font-semibold transition-[background-color,transform] duration-150 ease-out active:scale-[0.97]',
              'bg-signal text-[#03100f] hover:bg-signal-light',
              'disabled:cursor-not-allowed disabled:opacity-40'
            )}
          >
            {saving ? t.common.saving : t.common.saveChanges}
          </button>
        </>
      )}
    </div>
  )
}

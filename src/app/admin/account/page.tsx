export const revalidate = 0

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { getAdminT } from '@/lib/admin-lang'
import { adminDate } from '@/lib/admin-i18n'
import { RoleBadge } from '../users/badges'
import { ProfileCard } from '../users/[id]/AccountPanels'
import { ChangeOwnPassword, SignOutOtherDevices } from './OwnAccountForms'

/** The signed-in admin's own account: profile, password, sessions. */
export default async function AdminAccountPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { lang, t } = getAdminT()
  const tu = t.users

  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, createdAt: true, hashedPassword: true },
  })
  if (!me) redirect('/login')

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.ACCOUNT</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{tu.myAccount}</h1>
        <p className="mt-1 text-sm text-text-secondary">{tu.accountHint}</p>
      </div>

      <ProfileCard
        userId={me.id}
        name={me.name}
        email={me.email}
        canEdit
        rows={[
          { label: tu.name, value: me.name || '—' },
          { label: t.common.email, value: me.email },
          { label: tu.role, value: <RoleBadge role={me.role} t={tu} /> },
          { label: tu.joined, value: adminDate(me.createdAt, lang) },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <ChangeOwnPassword hasPassword={!!me.hashedPassword} />
        {me.hashedPassword && <SignOutOtherDevices />}
      </div>
    </div>
  )
}

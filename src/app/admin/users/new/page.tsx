import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin, isSuperAdmin } from '@/lib/permissions'
import { getAdminT } from '@/lib/admin-lang'
import { CreateUserForm } from './CreateUserForm'

export default async function AdminNewUserPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { t } = getAdminT()

  return (
    <div className="max-w-xl space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1 text-xs text-text-muted transition-colors hover:text-signal">
        {t.users.back}
      </Link>
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.USERS</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{t.users.newTitle}</h1>
        <p className="mt-1 text-sm leading-relaxed text-text-secondary">{t.users.newHint}</p>
      </div>
      <CreateUserForm actorIsSuper={isSuperAdmin(session.user.role)} />
    </div>
  )
}

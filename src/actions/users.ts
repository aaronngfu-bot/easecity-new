'use server'

import bcrypt from 'bcryptjs'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { canManageAccount, isAdmin, isSuperAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { logAction } from '@/lib/audit'
import { rateLimit } from '@/lib/rate-limit'
import { EMAIL_RE } from '@/lib/line-items'
import { generatePassword, passwordProblem } from '@/lib/password-policy'

/**
 * User management for the admin console. Results carry an error code
 * instead of throwing (production hides thrown messages); the UI translates
 * codes via t.users.errors. Nobody changes their own password, role or
 * status from another account's page — their own password goes through
 * changeOwnPassword, which asks for the current one.
 *
 * No revalidatePath on actions whose result stays on screen (a generated
 * password): it remounts the page and the password would be lost. The
 * pages are dynamic; the client calls router.refresh() instead.
 */
export type UserResult<T = object> = ({ ok: true } & T) | { ok: false; error: string }

const ROLES = ['MEMBER', 'ADMIN', 'SUPER_ADMIN'] as const

class UserError extends Error {}
const fail = (code: string): never => {
  throw new UserError(code)
}

async function run<T extends object>(fn: () => Promise<T>): Promise<UserResult<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message }
    console.error('[actions/users]', e)
    return { ok: false, error: 'FAILED' }
  }
}

async function actor() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id || !isAdmin(session.user.role)) fail('FORBIDDEN')
  return session!.user
}

async function target(id: string) {
  return (await prisma.user.findUnique({ where: { id } })) ?? fail('NOT_FOUND')
}

function checkPassword(pw: string) {
  const problem = passwordProblem(pw)
  if (problem) fail(`PASSWORD_${problem.toUpperCase()}`)
}

const hash = (pw: string) => bcrypt.hash(pw, 12)

async function log(actorId: string, action: string, targetId: string, changes?: Record<string, unknown>) {
  await logAction({ userId: actorId, action, targetType: 'User', targetId, changes, headers: headers() })
}

function cleanProfile(input: { name: string; email: string }) {
  const name = input.name.trim().slice(0, 100)
  const email = input.email.trim().toLowerCase().slice(0, 255)
  if (!name) fail('NAME_REQUIRED')
  if (!EMAIL_RE.test(email)) fail('INVALID_EMAIL')
  return { name, email }
}

export async function createUser(input: { name: string; email: string; role: string; password?: string }) {
  return run(async () => {
    const me = await actor()
    const { name, email } = cleanProfile(input)
    if (!(ROLES as readonly string[]).includes(input.role)) fail('FORBIDDEN')
    if (input.role === 'SUPER_ADMIN' && !isSuperAdmin(me.role)) fail('FORBIDDEN')
    if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) fail('EMAIL_TAKEN')

    const typed = input.password?.trim() ? input.password : null
    const password = typed ?? generatePassword()
    checkPassword(password)
    const user = await prisma.user.create({
      data: { name, email, role: input.role, status: 'ACTIVE', hashedPassword: await hash(password) },
      select: { id: true },
    })
    await log(me.id, 'user.create', user.id, { email, role: input.role })
    return { id: user.id, password: typed ? null : password }
  })
}

export async function updateUserProfile(id: string, input: { name: string; email: string }) {
  return run(async () => {
    const me = await actor()
    const user = await target(id)
    if (id !== me.id && !canManageAccount(me.role, user.role)) fail('FORBIDDEN')
    const { name, email } = cleanProfile(input)
    if (email !== user.email && (await prisma.user.findUnique({ where: { email }, select: { id: true } }))) fail('EMAIL_TAKEN')

    await prisma.user.update({ where: { id }, data: { name, email, ...(email !== user.email && { emailVerified: null }) } })
    await log(me.id, 'user.profile', id, { before: { name: user.name, email: user.email }, after: { name, email } })
    return {}
  })
}

/** Sets someone else's password (typed, or generated and returned once)
 *  and signs them out on every device. */
export async function resetUserPassword(id: string, password?: string) {
  return run(async () => {
    const me = await actor()
    if (id === me.id) fail('SELF')
    const user = await target(id)
    if (!canManageAccount(me.role, user.role)) fail('FORBIDDEN')
    const typed = password?.trim() ? password : null
    const next = typed ?? generatePassword()
    checkPassword(next)
    await prisma.user.update({ where: { id }, data: { hashedPassword: await hash(next), sessionsValidAfter: new Date() } })
    await log(me.id, 'user.password_reset', id, { generated: !typed })
    return { password: typed ? null : next }
  })
}

export async function signOutEverywhere(id: string) {
  return run(async () => {
    const me = await actor()
    if (id === me.id) fail('SELF')
    const user = await target(id)
    if (!canManageAccount(me.role, user.role)) fail('FORBIDDEN')
    await prisma.user.update({ where: { id }, data: { sessionsValidAfter: new Date() } })
    await log(me.id, 'user.sessions_revoked', id)
    return {}
  })
}

/** Permanent delete: super admin only, and only for accounts with nothing
 *  that must be kept (orders, logged admin actions) — suspend the rest. */
export async function deleteUser(id: string) {
  return run(async () => {
    const me = await actor()
    if (!isSuperAdmin(me.role)) fail('FORBIDDEN')
    if (id === me.id) fail('SELF')
    const user = await target(id)
    const [orders, logs] = await Promise.all([
      prisma.order.count({ where: { userId: id } }),
      prisma.auditLog.count({ where: { userId: id } }),
    ])
    if (orders || logs) fail('HAS_RECORDS')
    await prisma.user.delete({ where: { id } })
    await log(me.id, 'user.delete', id, { email: user.email, name: user.name })
    revalidatePath('/admin/users')
    return {}
  })
}

async function verifyOwn(password: string, requireExisting: boolean) {
  const me = await actor()
  const { allowed } = await rateLimit(`own-password:${me.id}`, 5, 15 * 60_000)
  if (!allowed) fail('RATE_LIMITED')
  const user = await target(me.id)
  if (user.hashedPassword ? !(await bcrypt.compare(password, user.hashedPassword)) : requireExisting) fail('WRONG_PASSWORD')
  return user
}

/** The signed-in admin's own password. Every session ends, this one too —
 *  the client signs straight back in with the new password. */
export async function changeOwnPassword(input: { current: string; next: string }) {
  return run(async () => {
    const user = await verifyOwn(input.current, false)
    checkPassword(input.next)
    await prisma.user.update({ where: { id: user.id }, data: { hashedPassword: await hash(input.next), sessionsValidAfter: new Date() } })
    await log(user.id, 'account.password_change', user.id)
    return { email: user.email }
  })
}

/** Ends the admin's sessions on other devices; the client signs this one back in. */
export async function signOutMyOtherSessions(input: { password: string }) {
  return run(async () => {
    const user = await verifyOwn(input.password, true)
    await prisma.user.update({ where: { id: user.id }, data: { sessionsValidAfter: new Date() } })
    await log(user.id, 'user.sessions_revoked', user.id)
    return { email: user.email }
  })
}

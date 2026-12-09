/**
 * Password rule shared by sign-up, admin-set passwords and "change my
 * password" (same rule as /api/auth/register). Safe in client components.
 */
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 100

export type PasswordProblem = 'short' | 'long' | 'upper' | 'number'

export function passwordProblem(pw: string): PasswordProblem | null {
  if (pw.length < PASSWORD_MIN) return 'short'
  if (pw.length > PASSWORD_MAX) return 'long'
  if (!/[A-Z]/.test(pw)) return 'upper'
  if (!/[0-9]/.test(pw)) return 'number'
  return null
}

/** No 0/O, 1/l/I — the password is often read out over the phone. */
const UPPER = 'ABCDEFGHJKMNPQRSTUVWXYZ'
const LOWER = 'abcdefghjkmnpqrstuvwxyz'
const DIGIT = '23456789'

/** 14 characters, at least one of each class, from a CSPRNG. */
export function generatePassword(length = 14): string {
  const all = UPPER + LOWER + DIGIT
  const bytes = new Uint32Array(length * 2)
  globalThis.crypto.getRandomValues(bytes)
  const pick = (set: string, n: number) => set[n % set.length]
  const chars = [pick(UPPER, bytes[0]), pick(LOWER, bytes[1]), pick(DIGIT, bytes[2])]
  for (let i = 3; i < length; i++) chars.push(pick(all, bytes[i]))
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[length + i] % (i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

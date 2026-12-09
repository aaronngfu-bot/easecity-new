/**
 * How a quote can be accepted, and how it can reach the client without the
 * system email. Safe in client components.
 *
 * T&C clause 2 counts as acceptance: signing (by hand or electronically),
 * confirming online, paying any amount under the quote, or a matching PO.
 * Email, message and verbal confirmations can be recorded, but are not
 * listed there — the UI asks for a signed copy or online confirmation too.
 */
export const STAFF_ACCEPTANCE_METHODS = ['signed_copy', 'payment', 'email', 'message', 'verbal', 'other'] as const
export type StaffAcceptanceMethod = (typeof STAFF_ACCEPTANCE_METHODS)[number]
export type AcceptanceMethod = StaffAcceptanceMethod | 'online' | 'po'

/** Methods T&C clause 2 names as acceptance. */
export const CLAUSE_2_METHODS: readonly string[] = ['signed_copy', 'payment', 'online', 'po']

export const SENT_CHANNELS = ['message', 'own_email', 'in_person', 'other'] as const
export type SentChannel = (typeof SENT_CHANNELS)[number]

export function isStaffAcceptanceMethod(v: unknown): v is StaffAcceptanceMethod {
  return typeof v === 'string' && (STAFF_ACCEPTANCE_METHODS as readonly string[]).includes(v)
}

export function isSentChannel(v: unknown): v is SentChannel {
  return typeof v === 'string' && (SENT_CHANNELS as readonly string[]).includes(v)
}

/** Event detail token translated by DocTimeline, e.g. "@via.email Mr Chan". */
export function detailToken(key: string, rest?: string | null): string {
  return rest?.trim() ? `@${key} ${rest.trim()}` : `@${key}`
}

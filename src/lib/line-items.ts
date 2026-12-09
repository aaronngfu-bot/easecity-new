/**
 * Line items shared by quotes, invoices, orders and receipts. Stored as a
 * JSON string column; unitPrice is in the smallest currency unit (cents).
 */
export interface LineItem {
  description: string // first line = title, further lines = details (see quote-description)
  qty: number
  unitPrice: number
}

/** Validates untrusted input from an admin form; throws a user-facing message. */
export function parseLineItems(raw: unknown): LineItem[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('Add at least one line item')
  return raw.map((it) => {
    const { description, qty, unitPrice } = it as Record<string, unknown>
    if (typeof description !== 'string' || !description.trim()) throw new Error('Item description required')
    const q = Number(qty)
    const p = Number(unitPrice)
    if (!Number.isFinite(q) || q < 1 || q > 100000) throw new Error('Invalid quantity')
    if (!Number.isFinite(p) || p < 0) throw new Error('Invalid unit price')
    return { description: description.trim().slice(0, 1500), qty: Math.round(q), unitPrice: Math.round(p) }
  })
}

/** Reads a stored items column, tolerating the Stripe-order shape ({ quantity }). */
export function readLineItems(json: string | null | undefined): LineItem[] {
  if (!json) return []
  try {
    const parsed = JSON.parse(json)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((it: Record<string, unknown>) => ({
        description: String(it.description ?? it.priceId ?? ''),
        qty: Number(it.qty ?? it.quantity ?? 1),
        unitPrice: Number(it.unitPrice ?? 0),
      }))
      .filter((it) => it.description)
  } catch {
    return []
  }
}

export function lineItemsTotal(items: LineItem[]): number {
  return items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0)
}

export function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

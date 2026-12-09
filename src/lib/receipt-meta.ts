/** How a receipt was paid: the method recorded in its meta, else the source
 *  (Stripe receipts carry none). */
export function receiptMethod(receipt: { meta: string | null; source: string }): string {
  if (receipt.meta) {
    try {
      const m = JSON.parse(receipt.meta).paymentMethod
      if (typeof m === 'string' && m) return m
    } catch { /* ignore */ }
  }
  return receipt.source === 'stripe' ? 'stripe' : 'bank'
}

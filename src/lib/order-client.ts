/** Display reference for an order (orders have no number of their own). */
export function orderRef(id: string): string {
  return `ORD-${id.slice(-6).toUpperCase()}`
}

/** Who an order is for: manual orders keep the client in metadata; online
 *  orders belong to the site account that paid. */
export function orderClient(order: { metadata: string | null; user: { name: string | null; email: string } }) {
  try {
    const meta = JSON.parse(order.metadata || '{}') as {
      clientName?: string; clientEmail?: string | null; clientPhone?: string; source?: string; quoteNumber?: string; notes?: string
    }
    if (meta.clientName) {
      return {
        name: meta.clientName, email: meta.clientEmail ?? null, phone: meta.clientPhone ?? null,
        source: meta.source ?? 'manual', notes: meta.notes ?? null, quoteNumber: meta.quoteNumber ?? null,
      }
    }
    return { name: order.user.name || order.user.email, email: order.user.email, phone: null, source: meta.source ?? 'online', notes: null, quoteNumber: meta.quoteNumber ?? null }
  } catch {
    return { name: order.user.name || order.user.email, email: order.user.email, phone: null, source: 'online', notes: null, quoteNumber: null }
  }
}

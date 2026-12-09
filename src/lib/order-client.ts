/** Who an order is for: manual orders keep the client in metadata; online
 *  orders belong to the site account that paid. */
export function orderClient(order: { metadata: string | null; user: { name: string | null; email: string } }) {
  try {
    const meta = JSON.parse(order.metadata || '{}') as { clientName?: string; clientEmail?: string | null; source?: string; quoteNumber?: string; notes?: string }
    if (meta.clientName) {
      return { name: meta.clientName, email: meta.clientEmail ?? null, source: meta.source ?? 'manual', notes: meta.notes ?? null, quoteNumber: meta.quoteNumber ?? null }
    }
    return { name: order.user.name || order.user.email, email: order.user.email, source: meta.source ?? 'online', notes: null, quoteNumber: meta.quoteNumber ?? null }
  } catch {
    return { name: order.user.name || order.user.email, email: order.user.email, source: 'online', notes: null, quoteNumber: null }
  }
}

export const ORDER_STATUSES = ['created', 'pending_payment', 'paid', 'fulfilled', 'completed', 'cancelled', 'refunded'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

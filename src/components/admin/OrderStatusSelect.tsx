'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setOrderStatus } from '@/actions/orders'
import { ORDER_STATUSES, type OrderStatus } from '@/lib/order-status'
import { inputCls } from '@/components/admin/form-styles'

export function OrderStatusSelect({ id, status }: { id: string; status: string }) {
  const router = useRouter()
  const [value, setValue] = useState(status)
  const [pending, startTransition] = useTransition()

  const change = (next: string) => {
    setValue(next)
    startTransition(async () => {
      await setOrderStatus(id, next as OrderStatus)
      router.refresh()
    })
  }

  return (
    <select value={value} onChange={(e) => change(e.target.value)} disabled={pending} className={`${inputCls} w-auto py-1.5 text-xs`} aria-label="Order status">
      {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
    </select>
  )
}

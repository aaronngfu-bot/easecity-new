import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { OrderForm } from '@/components/admin/OrderForm'

export default async function NewOrderPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.ORDERS</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">New order</h1>
      </div>
      <div className="rounded-lg border border-border bg-bg-surface p-6">
        <OrderForm />
      </div>
    </div>
  )
}

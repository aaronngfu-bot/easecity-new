import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { ReceiptForm } from '@/components/admin/ReceiptForm'

export default async function NewReceiptPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.RECEIPTS</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">New receipt</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Paid against an invoice? Use “Receipt” on the invoice instead — it links the two and marks it paid.
        </p>
      </div>
      <div className="rounded-lg border border-border bg-bg-surface p-6">
        <ReceiptForm />
      </div>
    </div>
  )
}

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { getAdminT } from '@/lib/admin-lang'
import { InvoiceForm } from '@/components/admin/InvoiceForm'

export default async function NewInvoicePage() {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { t } = getAdminT()

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="label-mono mb-2 text-signal">ADMIN.INVOICES</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{t.invoice.newTitle}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t.invoice.newHint}</p>
      </div>
      <div className="rounded-lg border border-border bg-bg-surface p-6">
        <InvoiceForm />
      </div>
    </div>
  )
}

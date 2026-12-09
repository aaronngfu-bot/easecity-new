import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { ReceiptView } from '@/components/commerce/ReceiptView'
import { DeleteDocButton } from '@/components/admin/DocActions'

/** Admin view of a receipt (admin check; renders the shared receipt view). */
export default async function AdminReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }
  const { id } = await params

  const receipt = await prisma.receipt.findUnique({ where: { id } })
  if (!receipt) notFound()

  return (
    <div className="space-y-4">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 pt-4 sm:pt-8">
        <Link href="/admin/receipts" className="signal-secondary">← Receipts</Link>
        <div className="flex items-center gap-4 text-sm">
          <a href={`/api/receipt/${receipt.id}/pdf`} target="_blank" rel="noopener noreferrer" className="text-signal hover:text-signal-light">PDF</a>
          <a href={`/api/receipt/${receipt.id}/pdf?chop=1`} target="_blank" rel="noopener noreferrer" className="text-text-secondary hover:text-signal">PDF with chop</a>
          <DeleteDocButton kind="receipt" id={receipt.id} label={receipt.number} redirectTo="/admin/receipts" className="text-status-danger/80 transition-colors hover:text-status-danger disabled:opacity-40" />
        </div>
      </div>
      <ReceiptView
        receipt={{
          id: receipt.id,
          number: receipt.number,
          clientName: receipt.clientName,
          clientEmail: receipt.clientEmail,
          amount: receipt.amount,
          currency: receipt.currency,
          source: receipt.source,
          issuedAt: receipt.issuedAt.toISOString(),
          quoteId: receipt.quoteId,
        }}
        language="en"
      />
    </div>
  )
}

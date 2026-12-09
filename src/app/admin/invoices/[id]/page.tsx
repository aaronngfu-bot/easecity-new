export const revalidate = 0

import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { getCompanyPayDetails } from '@/lib/company-details'
import { readLineItems } from '@/lib/line-items'
import { InvoiceForm } from '@/components/admin/InvoiceForm'
import { DocIssuerPanel } from '@/components/admin/DocIssuerPanel'
import { DeleteDocButton } from '@/components/admin/DocActions'
import { IssueReceiptButton } from '@/components/admin/IssueReceiptButton'

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) redirect('/dashboard')
  const { id } = await params

  const invoice = await prisma.invoice.findUnique({ where: { id } })
  if (!invoice) notFound()
  const [company, quote, receipt] = await Promise.all([
    getCompanyPayDetails(),
    invoice.quoteId ? prisma.quote.findUnique({ where: { id: invoice.quoteId }, select: { id: true, number: true } }) : null,
    prisma.receipt.findFirst({ where: { invoiceId: invoice.id }, select: { id: true, number: true } }),
  ])

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.INVOICES</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{invoice.number}</h1>
          <p className="mt-1 font-mono text-xs uppercase tracking-[0.14em] text-text-muted">
            {invoice.status}
            {quote && (
              <>
                {' · from '}
                <Link href={`/admin/quotes/${quote.id}`} className="text-signal hover:underline">{quote.number}</Link>
              </>
            )}
            {receipt && (
              <>
                {' · receipt '}
                <Link href={`/admin/receipts/${receipt.id}`} className="text-signal hover:underline">{receipt.number}</Link>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {!receipt && invoice.status !== 'void' && (
            <span className="rounded-lg border border-status-success/30 px-4 py-2">
              <IssueReceiptButton invoiceId={invoice.id} />
            </span>
          )}
          <DeleteDocButton kind="invoice" id={invoice.id} label={invoice.number} redirectTo="/admin/invoices" className="text-sm text-status-danger/80 transition-colors hover:text-status-danger disabled:opacity-40" />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-bg-surface p-6">
        <InvoiceForm
          invoice={{
            id: invoice.id,
            clientName: invoice.clientName,
            clientEmail: invoice.clientEmail,
            clientAddress: invoice.clientAddress,
            language: invoice.language,
            currency: invoice.currency,
            items: readLineItems(invoice.items),
            notes: invoice.notes,
            issuedAt: invoice.issuedAt.toISOString(),
            dueDate: invoice.dueDate ? invoice.dueDate.toISOString() : null,
            poNumber: invoice.poNumber,
            paymentMode: invoice.paymentMode,
            status: invoice.status,
          }}
        />
      </div>
      <div className="rounded-lg border border-border bg-bg-surface p-6">
        <DocIssuerPanel
          kind="invoice"
          docId={invoice.id}
          initial={{
            name: invoice.issuerName,
            email: invoice.issuerEmail,
            title: invoice.issuerTitle,
            signatureUrl: invoice.issuerSignatureUrl,
            chop: invoice.issuerChop,
          }}
          defaults={{ name: company.contactName, email: company.contactEmail, title: company.contactTitle }}
          chopUrl={company.companyChopUrl}
          defaultLang={invoice.language === 'en' ? 'en' : 'zh'}
        />
      </div>
    </div>
  )
}

import { redirect, notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { QuoteForm } from '@/components/admin/QuoteForm'
import { DocIssuerPanel } from '@/components/admin/DocIssuerPanel'
import { QuotePoPanel } from '@/components/admin/QuotePoPanel'
import { CreateInvoiceButton, DeleteDocButton } from '@/components/admin/DocActions'
import { getCompanyPayDetails } from '@/lib/company-details'

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !isAdmin(session.user.role)) {
    redirect('/dashboard')
  }
  const { id } = await params

  const quote = await prisma.quote.findUnique({ where: { id } })
  if (!quote) notFound()
  const company = await getCompanyPayDetails()

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono mb-2 text-signal">ADMIN.QUOTES</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.05em] text-text-primary">{quote.number}</h1>
          <p className="mt-1 font-mono text-xs uppercase tracking-[0.14em] text-text-muted">{quote.status}</p>
        </div>
        <div className="flex items-center gap-4">
          {!['paid', 'cancelled'].includes(quote.status) && (
            <CreateInvoiceButton
              quoteId={quote.id}
              className="rounded-lg border border-signal/40 bg-signal/15 px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal/25 disabled:opacity-40"
            >
              Create invoice 開發票
            </CreateInvoiceButton>
          )}
          <DeleteDocButton kind="quote" id={quote.id} label={quote.number} redirectTo="/admin/quotes" className="text-sm text-status-danger/80 transition-colors hover:text-status-danger disabled:opacity-40" />
        </div>
      </div>
      <div className="rounded-lg border border-border bg-bg-surface p-6">
        {quote.signedPdfUrl && (
          <div className="mb-5 rounded-lg border border-status-success/30 bg-status-success/10 p-4">
            <p className="text-sm font-medium text-status-success">Client returned a signed PDF</p>
            <p className="mt-0.5 text-xs text-text-muted">{quote.signedPdfName}</p>
            <a
              href={quote.signedPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-xs text-signal underline-offset-2 hover:underline"
            >
              Download signed PDF →
            </a>
          </div>
        )}
        <QuoteForm
          quote={{
            id: quote.id,
            clientName: quote.clientName,
            clientEmail: quote.clientEmail,
            clientPhone: quote.clientPhone,
            language: quote.language,
            currency: quote.currency,
            items: JSON.parse(quote.items),
            notes: quote.notes,
            validUntil: quote.validUntil ? quote.validUntil.toISOString() : null,
            paymentMode: quote.paymentMode,
            paymentTermsKind: quote.paymentTermsKind,
            paymentTermsCustom: quote.paymentTermsCustom,
            status: quote.status,
          }}
        />
      </div>
      <div className="rounded-lg border border-border bg-bg-surface p-6">
        <QuotePoPanel quoteId={quote.id} quoteNumber={quote.number} poNumber={quote.poNumber} status={quote.status} />
      </div>
      <div className="rounded-lg border border-border bg-bg-surface p-6">
        <DocIssuerPanel
          kind="quote"
          docId={quote.id}
          initial={{
            name: quote.issuerName,
            email: quote.issuerEmail,
            title: quote.issuerTitle,
            signatureUrl: quote.issuerSignatureUrl,
            chop: quote.issuerChop,
          }}
          defaults={{ name: company.contactName, email: company.contactEmail, title: company.contactTitle }}
          chopUrl={company.companyChopUrl}
          defaultLang={quote.language === 'en' ? 'en' : 'zh'}
        />
      </div>
    </div>
  )
}

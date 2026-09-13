'use client'

/**
 * Server-generated PDF download button — hits the tokened PDF API route.
 * `download` attribute forces the browser to save the file with the doc
 * number as its name instead of opening the viewer (tab title is the
 * document number either way, via PDF metadata).
 */
export function PdfButton({ quoteId, token, label }: { quoteId: string; token: string; label: string }) {
  return (
    <a
      href={`/api/quote/${quoteId}/pdf?token=${encodeURIComponent(token)}`}
      download
      className="mx-auto block w-full rounded-lg border border-signal/40 bg-signal/10 px-5 py-2.5 text-center text-sm font-medium text-signal transition-colors hover:bg-signal/20"
    >
      {label}
    </a>
  )
}

export function ReceiptPdfButton({ receiptId, token, label }: { receiptId: string; token: string; label: string }) {
  return (
    <a
      href={`/api/receipt/${receiptId}/pdf?token=${encodeURIComponent(token)}`}
      download
      className="receipt-noprint mx-auto block w-full rounded-lg border border-signal/40 bg-signal/10 px-5 py-2.5 text-center text-sm font-medium text-signal transition-colors hover:bg-signal/20"
    >
      {label}
    </a>
  )
}

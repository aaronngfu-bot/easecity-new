/**
 * Per-quote Payment Terms. One set of T&C serves every client; the Payment
 * Terms on each quotation (which clause 4 makes prevail) separate the two
 * kinds of client. Safe to import from client components.
 */
export const PAYMENT_TERMS_KINDS = ['standard', 'po', 'custom'] as const
export type PaymentTermsKind = (typeof PAYMENT_TERMS_KINDS)[number]

export const PAYMENT_TERMS_PRESETS: Record<Exclude<PaymentTermsKind, 'custom'>, { label: string; en: string; zh: string; dueDays: number }> = {
  standard: {
    label: 'Standard — 50% deposit, balance 14 days 一般客戶',
    en: '50% deposit on acceptance. We will invoice the balance upon completion and delivery of the agreed work. Payment is due within 14 calendar days of the invoice date.',
    zh: '接納時繳付 50% 訂金。本公司將於完成並交付協定工作後就餘額開出發票，客戶須於發票日期起 14 個曆日內付清。',
    dueDays: 14,
  },
  po: {
    label: 'Approved corporate — PO, no deposit, 30 days 獲批企業客戶',
    en: 'No deposit is required. We will invoice 100% of the quoted fees upon completion and delivery of the agreed work. Payment is due within 30 calendar days of the invoice date. Please quote our quotation number on your purchase order.',
    zh: '毋須支付訂金。本公司將於完成並交付協定工作後，就報價費用全數開出發票，客戶須於發票日期起 30 個曆日內付清。請於採購單上註明本報價單編號。',
    dueDays: 30,
  },
}

export function isPaymentTermsKind(v: unknown): v is PaymentTermsKind {
  return typeof v === 'string' && (PAYMENT_TERMS_KINDS as readonly string[]).includes(v)
}

/** The Payment Terms text printed on a quote in the given language. */
export function paymentTermsText(kind: string, custom: string | null | undefined, lang: 'en' | 'zh'): string {
  if (kind === 'custom' && custom?.trim()) return custom.trim()
  const preset = PAYMENT_TERMS_PRESETS[kind === 'po' ? 'po' : 'standard']
  return preset[lang]
}

/** Days from invoice date to due date for an invoice raised from this quote. */
export function invoiceDueDays(kind: string): number {
  return kind === 'po' ? PAYMENT_TERMS_PRESETS.po.dueDays : PAYMENT_TERMS_PRESETS.standard.dueDays
}

-- Per-quote payment terms (standard / approved-corporate PO / custom), the
-- client's PO number on quotes and invoices, and a frozen T&C snapshot per
-- quote. Additive and idempotent.
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "paymentTermsKind" TEXT NOT NULL DEFAULT 'standard';
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "paymentTermsCustom" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "poNumber" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "termsSnapshot" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "poNumber" TEXT;

-- Quotes issued before per-quote terms printed the global setting; keep
-- printing exactly that text for them.
UPDATE "Quote"
SET "paymentTermsKind" = 'custom',
    "paymentTermsCustom" = COALESCE(
      (SELECT NULLIF(TRIM("value"), '') FROM "SiteSetting" WHERE "key" = 'pay:paymentTerms'),
      '50% deposit on acceptance; balance within 14 days of invoice')
WHERE "paymentTermsCustom" IS NULL
  AND "paymentTermsKind" = 'standard'
  AND "createdAt" < TIMESTAMP '2026-12-09 10:30:00'; -- UTC; before per-quote terms shipped

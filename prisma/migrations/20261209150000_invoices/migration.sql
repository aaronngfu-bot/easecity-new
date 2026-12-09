-- Invoices (bill after delivery when the client never signs the quote),
-- plus receipt links to an invoice and receipt-owned line items for
-- standalone receipts. Additive and idempotent.
CREATE TABLE IF NOT EXISTS "Invoice" (
  "id" TEXT NOT NULL,
  "number" TEXT NOT NULL,
  "quoteId" TEXT,
  "orderId" TEXT,
  "clientName" TEXT NOT NULL,
  "clientEmail" TEXT,
  "clientAddress" TEXT,
  "language" TEXT NOT NULL DEFAULT 'en',
  "currency" TEXT NOT NULL DEFAULT 'hkd',
  "items" TEXT NOT NULL,
  "notes" TEXT,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dueDate" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'draft',
  "paymentMode" TEXT NOT NULL DEFAULT 'none',
  "accessToken" TEXT NOT NULL,
  "issuerName" TEXT,
  "issuerEmail" TEXT,
  "issuerTitle" TEXT,
  "issuerSignatureUrl" TEXT,
  "issuerSignedAt" TIMESTAMP(3),
  "issuerChop" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Invoice_number_key" ON "Invoice"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "Invoice_accessToken_key" ON "Invoice"("accessToken");

ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "invoiceId" TEXT;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "items" TEXT;

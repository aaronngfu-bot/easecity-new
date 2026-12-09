-- Activity log for quotes, invoices, receipts and orders (who did what, when).
-- Actor may be staff, the client or the system. Additive and idempotent.
CREATE TABLE IF NOT EXISTS "DocEvent" (
  "id" TEXT NOT NULL,
  "docType" TEXT NOT NULL,
  "docId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "actorId" TEXT,
  "actorName" TEXT,
  "detail" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "DocEvent_docType_docId_createdAt_idx" ON "DocEvent"("docType", "docId", "createdAt");

-- Our signatory on a quote: name / email / title, signature image and
-- whether the client-facing PDF carries the company chop. Additive and
-- idempotent so it can run against the existing db-push-managed database.
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "issuerName" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "issuerEmail" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "issuerTitle" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "issuerSignatureUrl" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "issuerSignedAt" TIMESTAMP(3);
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "issuerChop" BOOLEAN NOT NULL DEFAULT false;

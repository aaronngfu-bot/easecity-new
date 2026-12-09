-- How a quote was accepted, for acceptances recorded by staff (signed copy,
-- payment, email, message, verbal) as well as online and by PO. Additive
-- and idempotent; existing accepted quotes are backfilled from what they
-- already record.
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "acceptedVia" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "acceptedBy" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "acceptanceNote" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "acceptanceFileUrl" TEXT;
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "acceptanceFileName" TEXT;

UPDATE "Quote"
SET "acceptedVia" = CASE WHEN "poNumber" IS NOT NULL THEN 'po' ELSE 'online' END
WHERE "confirmedAt" IS NOT NULL AND "acceptedVia" IS NULL;

-- What was delivered for a PO stage (handover notes). Additive and idempotent.
ALTER TABLE "PoStage" ADD COLUMN IF NOT EXISTS "deliveryNote" TEXT;

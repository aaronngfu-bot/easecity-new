-- Sessions signed in before this moment are rejected: set by a password
-- reset or "sign out everywhere". Additive and idempotent.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "sessionsValidAfter" TIMESTAMP(3);

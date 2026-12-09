# Prisma migrations

## 20260427172000_ec_share_m2_foundation

Baseline migration for the current EaseCity web schema after the EC-Share M2 backend work.

It includes:

- Existing NextAuth, order, contact, chat, and audit-log tables.
- EC-Share M2 account/licensing tables: `Organization`, `OrgMember`, `EmailOtpChallenge`, `Trial`, and `Device`.
- Product-scoped subscriptions with `product`, `tier`, `seats`, optional `userId`, and optional `orgId`.

This migration is generated from the current Prisma schema as a baseline for new databases.
If a local database was already created with `prisma db push`, use Prisma's baseline/resolve workflow before applying migrations to that database.

## 20260505041000_stripe_webhook_events

Adds `StripeWebhookEvent`, a small persistent idempotency table keyed by Stripe `eventId`.

It is required before enabling Stripe webhooks in staging/production because the webhook handler records every processed event and ignores duplicate successful retries.

This migration is intentionally additive/idempotent for the existing Neon database:

- Adds `EmailOtpChallenge.purpose` if missing from a pre-baseline schema.
- Adds the `EmailOtpChallenge_email_purpose_createdAt_idx` index if missing.
- Creates `StripeWebhookEvent` and indexes if missing.

## 20261209150000_invoices

Adds the `Invoice` table and `Receipt.invoiceId` / `Receipt.items`. Additive and idempotent; apply with `prisma db execute --file prisma/migrations/20261209150000_invoices/migration.sql --schema prisma/schema.prisma`.

## 20261209180000_doc_events

`DocEvent`: activity log per document (created / sent / accepted / invoiced …) shown on the admin detail pages. Additive:

```bash
npx prisma db execute --file prisma/migrations/20261209180000_doc_events/migration.sql --schema prisma/schema.prisma
```

## 20261209170000_quote_payment_terms_po

Per-quote payment terms (`paymentTermsKind`: `standard` | `po` | `custom`, plus `paymentTermsCustom`), the client's PO number on `Quote` and `Invoice`, and `Quote.termsSnapshot` (T&C frozen when the quote is sent or accepted). Existing quotes are switched to `custom` with the global `pay:paymentTerms` text they were printed with. Additive and idempotent:

```bash
npx prisma db execute --file prisma/migrations/20261209170000_quote_payment_terms_po/migration.sql --schema prisma/schema.prisma
```

## 20261209120000_quote_issuer

Adds our-side signatory fields to `Quote` (`issuerName`, `issuerEmail`, `issuerTitle`, `issuerSignatureUrl`, `issuerSignedAt`, `issuerChop`), edited per quote in `/admin/quotes/[id]` and printed on the quote PDF.

Additive and idempotent (`ADD COLUMN IF NOT EXISTS`). Apply to the existing database with:

```bash
npx prisma db execute --file prisma/migrations/20261209120000_quote_issuer/migration.sql --schema prisma/schema.prisma
```

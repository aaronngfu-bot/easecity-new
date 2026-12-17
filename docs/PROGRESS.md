# EC-Share — Current Progress

> **Living document.** Updated every Cursor session that touches code or docs.
> Older session notes: [progress-archive/2026-08.md](progress-archive/2026-08.md).

---

## Last session: 2026-12-17 (purchase orders: documents required, delivery stages, client confirmations)

**Summary**: Purchase orders became records of their own (`PurchaseOrder`, `PoStage`, `PoAttachment`; migration `20261217230000_purchase_orders`). Recording a PO on a quote now requires the PO document (PDF / image / EML / MSG / DOCX / XLSX, up to 20 MB, uploaded browser → Vercel Blob through an admin-only token route with random-suffix URLs) plus the three match checks and at least one delivery stage; the first PO on an open quote accepts it, later ones are additional POs (one per phase). Each stage moves Not started → In progress → Delivered → Completed; completing records the client's confirmation (date, contact, pasted email/letter text and/or files — one of text or file required). The PO completes when all stages do; stages can be reopened, edited, removed, and invoiced individually (draft invoice with the stage amount and PO number). New `/admin/purchase-orders` list (search by PO number, client or quotation; status chips; progress; next due) and detail page (stages, documents, activity log). Quote status now counts a quote paid only when its receipts cover the total (stage billing); undoing a PO acceptance cancels its POs; invoice pages link their PO. Old `recordQuotePo` (number only) removed.

**Files changed**: `prisma/schema.prisma` + migration, `src/actions/{purchase-orders,quotes,receipts}.ts`, `src/lib/{purchase-orders,quote-status-sync,doc-events,admin-i18n}.ts`, `src/app/api/admin/purchase-orders/upload/route.ts`, `src/app/admin/purchase-orders/**`, `src/components/admin/po/*`, `src/app/admin/quotes/[id]/page.tsx`, `src/app/admin/invoices/[id]/page.tsx`, `src/components/admin/{AdminChrome,ConfirmDialog,DocStatus,StatusFilter}.tsx`, `src/i18n/translations.ts`; removed `QuotePoPanel.tsx`.

**Verified**: `tsc`, `next lint`, `next build` clean; Playwright end-to-end on a disposable quote with real Blob uploads (18 checks; quote, PO, invoice, events and blobs cleaned up).

---

## Previous session: 2026-12-10 (staff status changes: record acceptance, mark sent, undo, reopen; client-view preview)

**Summary**: Quotes accepted outside the client link can now be recorded by staff: a "Status & acceptance" panel on the quote page records acceptance by signed copy, payment, email, message, phone or other (date, client contact, note, optional proof file to Blob; email / message / verbal flagged as outside T&C clause 2), marks a draft as sent without email (WhatsApp / own email / in person; T&C frozen), undoes a mistaken acceptance (blocked once invoiced or paid; unpaid orders from it cancelled), extends an expired quote one month, and reopens a cancelled one. New `Quote.acceptedVia / acceptedBy / acceptanceNote / acceptanceFile*` (migration `20261210020000_quote_acceptance_record`, backfilled online / po). "Client view" opened by staff is now a preview — banner, accept and upload turned off; `confirmQuote` refuses admin sessions — so nothing is recorded in the client's name. Invoices: mark as sent without email, restore a voided invoice. Quote status now follows its documents (`syncQuoteStatus`): voiding / deleting / restoring invoices and receipts moves it between accepted, invoiced and paid. Activity log translates event detail tokens (`@via.email`, `@ch.message`).

**Files changed**: `src/actions/{quotes,invoices,receipts}.ts`, `src/lib/{quote-acceptance,quote-status-sync,admin-i18n}.ts`, `src/components/admin/{QuoteStatusPanel,SentChannelPicker,QuoteActions,InvoiceActions,ConfirmDialog,DocTimeline}.tsx`, `src/app/admin/quotes/[id]/page.tsx`, `src/app/api/admin/quotes/[id]/acceptance-file/route.ts`, `src/app/(public)/quote/[id]/page.tsx`, `src/components/commerce/QuoteView.tsx`, `prisma/schema.prisma` + migration.

**Verified**: `tsc`, `next lint`, `next build` clean; Playwright end-to-end on disposable quotes (cleaned up, incl. Blob file): mark sent, admin preview, acceptance with proof, undo, verbal acceptance → invoice → mark sent → void (quote back to accepted) → restore (invoiced), extend expired, cancel → reopen.

---

## Previous session: 2026-12-10 (admin user management; company logo in admin; rate-limit fail-fast)

**Summary**: Admin user management: create users (generated one-time or typed password), search and role/status filters on the list, edit name/email, set or generate a new password, "sign out everywhere", permanent delete (super admin; only accounts with no orders or logged admin actions), and a My account page (`/admin/account`) to change one's own password (current password required, rate-limited) or sign out other devices — the browser signs straight back in. Admins manage member accounts; only a super admin touches admin accounts (`canManageAccount`). Sessions now honour `User.sessionsValidAfter` (migration `20261210010000_user_sessions_valid_after`): the JWT callback re-reads status, role and revocation every 60s, so suspension, role changes and password resets reach open sessions within a minute. Admin sidebar shows the EaseCity mark (`BrandMark`) and the signed-in user with My account / Sign out. Found the Upstash Redis host no longer resolves (rate-limited requests took ~5s in production, 47s locally); `rate-limit.ts` now uses no retries, a 1.5s timeout and a 5-minute cooldown to the in-memory fallback.

**Files changed**: `src/actions/users.ts`, `src/lib/{password-policy,permissions,audit,auth,rate-limit,admin-i18n}.ts`, `src/types/next-auth.d.ts`, `src/app/admin/users/**`, `src/app/admin/account/**`, `src/app/admin/logs/page.tsx`, `src/components/admin/AdminChrome.tsx`, `src/components/{PillNav,pricing/PricingCards}.tsx`, `prisma/schema.prisma` + migration.

**Verified**: `tsc`, `next lint`, `next build` clean; Playwright end-to-end with disposable accounts (cleaned up): create + sign in, search, rename, reset (old password rejected, pre-reset session revoked after recheck, post-reset session kept), own password change keeps the session, admin locked out of super-admin credentials, delete.

---

## Previous session: 2026-12-09 (admin console audit: every page bilingual, row menus fixed, status guide)

**Summary**: Audited every admin page in EN and 繁中 with a local Playwright pass (all 200, no console errors). Translated the pages still in English: users list / detail / role form, live-support inbox and console (shared with the magic-link page), contact forms, audit log, blog, page images (incl. 繁中 slot labels and size notes), chart tooltips. Row "More" menu was clipped by the table's overflow: now portalled with fixed positioning, flips up near the bottom, closes on scroll / Esc, and lists every non-inline action (Chinese PDF and client view were missing); confirm and issue-receipt dialogs portalled too; row actions no longer wrap. Stray "—" under the created date removed when the creator is unknown. List pages for quotes, invoices, orders and receipts gained status filter chips with counts (`?status=`) and a "What do the statuses mean?" legend (`StatusFilter`). Sidebar grouped (sales documents / clients & enquiries / website content / system) with icons and an active-page highlight; labels aligned with page titles. Contact forms gained Reply by email + mark read / replied / archive (`actions/contacts.ts`). Admins can no longer change their own role or status (UI + API). Locked the seed demo account `user@easecity.com` (random password); `admin@easecity.com` left for the owner.

**Files changed**: `src/lib/admin-i18n.ts`, `src/components/admin/{DocActionBar,ConfirmDialog,IssueReceiptButton,StatusFilter,AdminChrome}.tsx`, `src/components/support/SupportConsole.tsx`, admin users / support / contacts / logs / blog / media / quotes / invoices / orders / receipts pages, `src/actions/contacts.ts`, `src/app/api/admin/users/[id]/route.ts`, `src/i18n/translations.ts`.

**Verified**: `tsc --noEmit`, `next lint`, `next build` clean; Playwright: row menus fully visible (top and bottom hit-tested) on first and last rows of quotes, receipts, orders, Esc closes; zh leftovers are client data only.

---

## Previous session: 2026-12-09 (admin console bilingual; orders and receipts rebuilt; production links and sender fixed)

**Summary**: Client links in emails pointed at `localhost` on Vercel because `NEXTAUTH_URL` was set to `http://localhost:3000` there and no public site URL existed; added `lib/site-url.ts` (`siteUrl()` prefers a non-local `SITE_URL`/`NEXT_PUBLIC_SITE_URL`, then the request host, then Vercel's production URL, never localhost on Vercel; `guardNextAuthUrl()` corrects NextAuth's URL at boot) and routed quotes, invoices, receipts, Stripe return URLs, signed-PDF and support emails, sitemap and robots through it. Document and contact-form emails now go out from `EaseCity <info@easecity.hk>` (`DOCS_EMAIL_FROM`; domain verified in Resend), reply-to the signatory; login codes stay on the auth sender. Admin console is now one language at a time following an EN / 繁中 switch in the header (`lib/admin-i18n.ts`, `getAdminT()` / `useAdminT()`): quotes, invoices, orders, receipts, their forms and panels, settings and dashboard. Orders and receipts rebuilt like quotes and invoices: overview, activity log, shared action bar (`DocActionBar`), status badges; orders get a display reference (`ORD-XXXXXX`), a client phone field and logged status changes; receipts can be voided (kept on record, PDF stamped VOID / 已作廢, invoice back to unpaid, order freed for a replacement), emailed and linked, with a PDF preview and an `?lang=zh` PDF.

**Files changed**: `src/lib/{site-url,admin-i18n,admin-lang,receipt-meta}.ts`, `src/components/admin/{DocActionBar,OrderActions,ReceiptActions,useAdminT}.tsx`, admin quote / invoice / order / receipt pages and forms, `src/actions/{quotes,invoices,receipts,orders,stripe}.ts`, `src/lib/{pdf-docs,receipt-pdf,auth,support}.ts`, `src/lib/email/send.ts`, `next.config.mjs`; removed `DocActions.tsx`, `ReceiptRowActions.tsx`.

**Verified**: `tsc --noEmit`, `next lint`, `next build` clean; voided receipt rendered in EN and ZH.

---

## Previous session: 2026-12-09 (quotation PDF: protective T&C, two-page layout, icon alignment)

**Summary**: Reviewed the quotation PDF by rendering it. Replaced the 10-clause default T&C with 19 clauses drafted for a HK company (acceptance incl. Cap. 553, deposit and late-payment interest, deemed acceptance, IP retained until full payment with background-IP carve-out and Cap. 528 s.15 override, licence terms for EC-Share, Cap. 71-aware liability cap, indemnity, non-solicitation, HK courts). T&C now render as two-column fine print with clause headings and step down 7.2→6.6pt to stay on one page. Payment details moved beside the total, so the quote is 2 pages instead of 3. Contact icons now use the same lucide paths as the web view. Fixed the CJK font: Noto Sans TC was CFF (`OTTO`) embedded as `CIDFontType2`, rendering wrong glyphs in MuPDF-based viewers; converted to TrueType with fontTools (glyphs padded to 4 bytes — fontkit's subsetter truncates odd-length glyphs under short `loca`), and subsetting is on, so PDFs went from ~5 MB to 30–120 KB. CJK wrap now breaks between characters with basic kinsoku. All public `admin@easecity.hk` replaced by `info@easecity.hk` (internal notification fallbacks unchanged); default payment terms aligned with T&C clause 4.

Follow-up same day: per-quote online PDF editor (`QuoteIssuerPanel` on `/admin/quotes/[id]`: our signatory name / email / title, signature image upload with paper background removed in-browser, chop toggle, live EN/繁中 preview, download); new `Quote.issuer*` columns (migration `20261209120000_quote_issuer`, applied with `prisma db execute`); item descriptions = title + detail/bullet lines; mixed-script lines set Latin in Helvetica; "Prepared by" block top-right; payment block gains FPS ID, payment reference, online-payment row; letterhead address can be hidden (`pay:hideAddress`); items table continues across pages. Fixed settings bugs: contact name/email/title and chop URL were dropped by the API schema (never saved).

**Files changed**: `src/lib/pdf-docs.ts`, `src/lib/company-details.ts`, `src/lib/quote-pdf.ts`, `src/lib/quote-description.ts`, `src/lib/client-image-upload.ts`, `src/components/admin/QuoteIssuerPanel.tsx`, `prisma/schema.prisma` + migration, `src/assets/fonts/NotoSansTC-Regular.ttf` (replaces `.otf`), admin settings page + API, 15 files for the email swap, `docs/*`.

**Verified**: `tsc --noEmit` and `next build` clean; EN/ZH quotes (with/without notes) 2 pages, receipts 1 page, rendered in both MuPDF and PDFium with zero broken glyphs in the embedded subsets.

---

## Previous session: 2026-08-31 (dev server `.next` corruption fixed; `/ec-share` hero no longer over-stretches on tall monitors)

**Summary**: Reported "the first section leaves too much empty space at large sizes." Before touching CSS, the live page was rendering completely unstyled — `getComputedStyle` on `.editorial_hero__57Eoa` showed `display: block`, `min-height: 0`, no padding, i.e. none of `editorial.module.css` was applying. The page's own `<link rel="stylesheet">` for `/_next/static/css/app/(public)/ec-share/page.css` was 404ing: a leftover symptom of the previous session's concurrent `next dev` + `next build` against the same `.next` directory (noted then as a risk, not fully cleared). Killed the stale dev server, deleted `.next`, restarted clean — the CSS chunk resolved and the page rendered correctly again.

With styling restored, the actual layout bug was measurable: `.hero` has `min-height: 100svh` with `justify-content: center` so the section never lets the next one peek above the fold. That is correct on ordinary laptop screens, where the hero's own content (icon+headline row, plate, stat row — roughly 1035px including padding at desktop widths) already exceeds a typical viewport. But `100svh` scales with the *monitor's* height, not the content's, so on anything taller than that — measured 2560×1440, a common desktop monitor — the section was forced to 1440px and the centered content sat in ~307px of pure air above the headline and ~267px below the stats, instead of the intended padding. Capped it: `min-height: min(100svh, 56.25rem)`. Below the 900px cap (virtually every laptop) nothing changes — content already decides the height there. Above it, the box now settles to its natural content height instead of stretching, so the padding is the only space left. Re-measured at 2560×1440 after the fix: gap above/below dropped to exactly `padding-top`/`padding-bottom` (104px / 64px), down from 307px / 267px.

**Files changed**: `app/(public)/ec-share/editorial.module.css`, `docs/PROGRESS.md`, `docs/CHANGELOG.md`.

**Verified**: `tsc --noEmit` clean, no new lints. Measured via CDP `Emulation.setDeviceMetricsOverride` + `getBoundingClientRect` at 1366×768 (content still exceeds viewport, no regression — next section still starts well below the fold), 1920×1080 (gap dropped from ~23px excess to 0), 1920×1200 and 2560×1440 (gap dropped from 200–300px excess to exactly the intended padding). Screenshot-confirmed the hero at the real browser viewport (1920×1080) still reads correctly.

---

## Earlier: 2026-08-24 to 2026-08-27

Site-image slots, product animations, Blob upload token, service-detail routes, `/ec-share` and `/services` passes — archived in full at [progress-archive/2026-08.md](progress-archive/2026-08.md).

---

## Milestone status

| Milestone | % | Target date | Blockers |
|-----------|----|-------------|----------|
| **M0 Foundation** | **100%** | — | — |
| **M0.5 Internal Test Build** | **~70%** | +1 week | Day 9–12 (device-card, installer, tester guide) |
| **M1 EC-Share Core** | **0%** | ~2026-07-02 | EV cert; accent color |
| **M2 Identity & Licensing** | **web/backend partial** | M1 + 3 weeks | Production Stripe/DNS/keys; desktop JWT |
| **M3 Invite Share** | **0%** | M2 + 4 weeks | libdatachannel |
| **M4 Enterprise** | **0%** | M3 + 3 weeks | First Enterprise prospect |

---

## Active blockers (founder action required)

1. **EV code-signing cert** — blocks M1 installer.
2. **Production API contract handoff** — staging + secrets/DNS.
3. **Stripe HK account** — blocks M2 revenue.
4. **DNS on `easecity.hk`** — `api.`, `share.`, `dl.`, `ecshare.`.

See `docs/FOUNDER_TODO.md`.

---

## Active blockers (web team action required)

1. Production hosting, email, rate-limit, and deny-list storage choices.
2. Production secrets: Stripe Price IDs, webhook secret, Ed25519 key, hosted env.
3. Upstash Redis host (`UPSTASH_REDIS_REST_URL`) no longer resolves (2026-12-10) — create a new database and update the env vars on Vercel, or remove them; until then rate limits are per-instance memory.

See `docs/WEB_TEAM_TASKS.md`.

---

## Recent changes log

- 2026-12-17 — PO stages record their delivery: "Mark delivered" opens a form for delivery date, delivery content (handover notes) and files (`PoStage.deliveryNote`, migration `20261217233000_po_stage_delivery_note`); editable later, files added to the stage as kind "delivery".

- 2026-12-17 — Purchase orders with required PO document, delivery stages (progress, client confirmation text/files, per-stage invoice), PO list/search and detail pages; quote "paid" only when receipts cover the total.

- 2026-12-10 — Staff can record quote acceptance outside the client link (signed copy, payment, email, message, phone; proof upload), mark quotes / invoices sent without email, undo acceptance, extend, reopen, restore void invoices; staff "Client view" is a read-only preview; quote status follows invoices and receipts.

- 2026-12-10 — Admin user management (create, search/filter, edit profile, set/generate password, sign out everywhere, delete, My account with own password change); sessions revocable via `User.sessionsValidAfter` (60s recheck); EaseCity mark in the admin sidebar; rate limiter fails fast when Upstash is down (host found unresolvable).

- 2026-12-09 — Admin audit: users, support, contacts, logs, blog, media and charts translated (EN / 繁中); row "More" menu no longer clipped (portal, flips up, Esc); status filters + status legend on document lists; grouped sidebar with active state; contact-form reply / status actions; self role/status change blocked; seed demo user locked.

- 2026-12-09 — Production links no longer point at `localhost` (`lib/site-url.ts`; NextAuth URL guarded on Vercel); document emails sent from `info@easecity.hk`. Admin console bilingual with an EN / 繁中 switch. Orders and receipts rebuilt with overview, activity log and action bar; receipts can be voided (PDF stamped VOID), emailed and previewed; orders take a client phone.

- 2026-12-09 — Admin console: quote and invoice detail pages now open on a read-only overview (client incl. phone, commercial terms, acceptance, linked documents, created / last sent by) with an activity log (`DocEvent`, migration `20261209180000_doc_events`; legacy moments reconstructed from timestamps); edit form, PO and signatory sections collapse below. Action bar / list rows with confirm dialogs (send, reset link, cancel, void, delete), non-destructive "Copy link" (`quoteLink`), new `voidInvoice`. PO-client quotes drop the "sign and return" footer.

- 2026-12-09 — One T&C, two kinds of client: per-quote Payment Terms (standard 50% / 14 days, approved corporate PO / no deposit / 30 days, or custom; `lib/payment-terms.ts`); acceptance by matching PO recorded in admin with a three-point match check; PO number printed on quotes and invoices; invoice due date follows the quote's terms; T&C frozen per quote on first send / acceptance (`Quote.termsSnapshot`). T&C clauses 2, 3, 4 and 17 rewritten to match (owner-approved, live, pending solicitor). Migration `20261209170000_quote_payment_terms_po` (existing quotes keep the text they were issued with).

- 2026-12-09 — T&C review pack: deal changes from the legal pass pulled back off the live quotes pending approval (live = wording-only, `docs/legal/quotation-terms/terms_source.py`); two-stage bilingual redline, clean Word draft with pending figures and solicitor flags (cl. 11, 12, 16), proposed delivery/acceptance procedure and non-solicitation fee basis, 6.6pt vs 8.5pt print comparison. PDF parser now tolerates `\r\n` in pasted T&C.

- 2026-12-09 — T&C legal-drafting pass (EN + 繁中): definitions line added; grammar fixes ("earlier of … and …", "infringe … or breach any law"); s.15 Cap. 528 framed as the parties' agreement; interest before and after judgment; legal costs on a full indemnity basis; withholding gross-up; cure period and insolvency events on termination; force-majeure long-stop (60 days); notices by email; non-solicitation fee as a reasonable pre-estimate. Still fits page 2 (EN 6.6pt, ZH 7.2pt).

- 2026-12-09 — Invoices + full document lifecycle in admin: `Invoice` model (migration `20261209150000_invoices`), invoice list / new / detail with signatory panel and PDF; create + delete for quotes, orders, invoices and receipts; receipts issue from an invoice or standalone. Document numbers now `EC-<KIND>-<YYMM>-<4 random>` (not a running count). PDF: total is a full-width row, bank details bottom-aligned above the signature block, currency stated once in column headers, receipt items listed once; quotes valid one month after issue by default.

- 2026-12-09 — Quote PDF follow-up (deployed from `main`): letterhead rule follows the contact row so a hidden address closes the gap and page 1 lifts with it; "Prepared by" block and payment-reference row removed as duplicates; signatory email becomes the quote email's reply-to; quote PDF route framable same-origin for the admin preview.

- 2026-12-09 — Quotation PDF: T&C rewritten (19 clauses, EN + 繁中) and set as two-column fine print that auto-fits one page; payment block moved beside the total on page 1 (quote now 2 pages, was 3); lucide contact icons centred on cap height; duplicate subtotal and footer contact row removed; page numbers added. CJK font converted to TrueType (fixes wrong glyphs in MuPDF viewers; PDFs ~5 MB → 30–120 KB); public contact email now `info@easecity.hk`. Then: per-quote online PDF editor (signatory, signature image, company chop, live preview), `Quote.issuer*` columns, multi-line item descriptions, FPS / reference payment rows, hideable address; settings save bug for contact + chop fixed.
- 2026-08-31 — Cleared a corrupted `.next` (stale dev server was 404ing the `/ec-share` CSS chunk, so the page rendered fully unstyled); capped the `/ec-share` hero's `min-height` so it no longer over-stretches with empty space on tall monitors (2560×1440 measured; excess gap gone).
- 2026-08-24 to 2026-08-27 — earlier site passes archived in [progress-archive/2026-08.md](progress-archive/2026-08.md).

---

## Next planned work (when founder says go)

1. Remaining Impeccable P1s: `/impeccable adapt`, `/impeccable distill`.
2. `/impeccable polish` after those, or `/impeccable init` to write `PRODUCT.md`.
3. Resume M0.5 Day 9+ when product work resumes.

---

## How this file is maintained

Updated by the Cursor agent at the end of sessions that modify code or docs (`.cursor/rules/update-progress.mdc`).

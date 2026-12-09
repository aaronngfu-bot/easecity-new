# Quotation T&C — review workflow

`terms_source.py` is the single source for the quotation terms in both languages:

- `base` — the text live before the 2026-12-09 legal pass (read from git, commit `7763d78`)
- `word` — wording edits only, same deal. **This is the live text** in `src/lib/company-details.ts`.
- `prop` — `word` plus deal changes **pending approval** (`CHANGES`, flagged PAY / LIAB / TERM)

Commercial figures are wrapped in `⟦…⟧` and shown as "pending confirmation" in the review pack.

## Rebuild the review pack

```bash
python docs/legal/quotation-terms/build_pack.py "<output folder>"
```

Produces the bilingual redline (`1_Redline_EN-ZH.pdf`), the clean draft for the solicitor
(`2_Clean_draft_for_legal_review.docx`) and `live_*.txt` / `proposed_*.txt`.

## After approval

1. Move approved changes from `prop_*` into `word_*` (or delete rejected `prop_*` fields).
2. Rebuild, then paste `live_en.txt` / `live_zh.txt` into `DEFAULT_TERMS_EN` / `DEFAULT_TERMS_ZH`.
3. If the larger T&C type is chosen, pass a fixed size to `drawTerms` (the review preview uses `termsSize: 8.5`).

Open items: solicitor review of clauses 11, 12, 16, 8(e) and the prevailing-language clause; every figure in `⟦…⟧`.

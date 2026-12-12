# A-06 — Transaction import correction

## Current status — 2026-11-28

Transaction Import is locally implemented as an editable operational pipeline.
It uploads real CSV files, applies column mapping, previews rows, validates and
corrects rows, blocks duplicate sources, enforces permissions and branch scope,
writes audit history, and executes valid rows through the A-02 engine.
Execution creates transactions in `PENDING_APPROVAL`; it does not post directly.
This is implementation and local verification evidence only.

Authoritative decisions and evidence:

- Owner decision: `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md:60-68` and
  `BLOCKERS_AND_DECISIONS.md:96` (`D-038`).
- Reconciliation: `A02_A06_RULE_RECONCILIATION_2026-11-27.md`.
- Local gate evidence: `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`.
- Prior independent audit: `A02_A06_EVIDENCE_AUDIT_2026-11-27.md`. That audit
  predates the latest harness work.
- Fresh independent review: `A02_A06_QA_REVIEW_2026-11-28.md`. The `qa-engineer`
  review found no contradiction in the nine review areas and retained FAIL for
  final acceptance and NO-GO production.
- Executed local PostgreSQL evidence: `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`.
- Additional read-only reviews: `INDEPENDENT_SECURITY_REVIEW_2026-11-28.md`,
  `PRODUCTION_READINESS_REVIEW_2026-11-28.md` and
  `FRONTEND_API_REVIEW_2026-11-28.md`.
- Fresh browser review pack: `VISUAL_REVIEW_PACK_2026-11-28.md`.

The 2026-11-18 acceptance run below remains historical baseline evidence.
It described a truthful read-only fix and must not be read as the current
product behavior.

## Status matrix

| Status | Result | Evidence |
|---|---|---|
| SOURCE VERIFIED | Partial — page actions and structure only | Wakandi exposes `Upload Transaction` and `Transaction Template`, the columns `Id`, `File`, `Batch Reference Id`, `Date`, `Status`, `Total Records`, `Uploaded Records`, `Uploaded By`, and `Filter by Status`. The upload wizard, template contents, validation, workflow and backend effects were not tested and are UNKNOWN. See `Import/Transaction/v3-import-transaction.md:13-48`. |
| IMPLEMENTED | Yes for the implemented subset; partial against the full owner requirement | `backend/Transactions/TransactionImportService.cs`, import routes in `backend/Program.cs`, import persistence in the transaction migration, and `src/accounts/ImportWorkspace.tsx`. Fee/tax ledger mappings and Finance configuration integration remain open. |
| AUTOMATED TESTED | Yes | Final complete backend suite passed 167/167 on 2026-11-28 after the duplicate-ledger guard. Focused Playwright passed 18/18 and the latest completed full Playwright run passed 224/224. Backend tests use an in-memory database and synthetic identity headers; Playwright is mock-based UI coverage. |
| BROWSER VERIFIED | Yes, mock-based only | Focused browser proof covers template download, custom column mapping, upload body, preview, correction with `PATCH`, revalidation, execution, duplicate-source blocking and permission-aware controls. It does not prove backend persistence or production behavior. |
| POSTGRESQL HARNESS | PASS locally for transaction and reporting; bootstrap BLOCKED locally; CI and production UNKNOWN | `backend.transaction.integration/Program.cs` contains preview, correction, execution, approval and journal checks. CI wiring is present. Locked restore, whitespace check and Release build passed locally. The transaction harness was executed against isolated disposable PostgreSQL and passed A-06 preview, correction, execution through A-02, approval and journal checks; see `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`. Bootstrap local runtime is BLOCKED; no CI result or production database evidence is claimed. |
| VISUALLY REVIEWED | No | A fresh 27-image desktop/320px mock-API pack was captured after the latest UI copy corrections and is recorded in `VISUAL_REVIEW_PACK_2026-11-28.md`. No human or vision-capable reviewer has approved it. |
| BUSINESS APPROVED | No | Owner requires editable import, but fee/tax mappings, product terminology for `IMPORTED`, and production acceptance remain open. |
| PRODUCTION CONFIGURATION VERIFIED | No | Finance-approved COA, tax and inter-branch mappings are not proven in the import path. A-03 production controls and production security evidence remain open. |

## Implemented behavior

- API routes are registered in `backend/Program.cs`:
  - `GET /api/imports/transactions/template`
  - `POST /api/imports/transactions`
  - `PATCH /api/imports/transactions/{batchId:guid}/rows/{rowId:guid}`
  - `POST /api/imports/transactions/{id:guid}/execute`
  - `GET /api/imports/transactions`
  - `GET /api/imports/transactions/{id:guid}`
- Upload parses the real CSV, applies configurable column mapping, validates
  rows against active COA ledgers and existing source references, persists
  row-level errors, and supports correction followed by revalidation.
- Execution calls `TransactionPostingService.CreateAsync` and `SubmitAsync`.
  It does not post directly and does not bypass approval, permissions,
  accounting validation, idempotency, branch scope or audit.
- Duplicate source references in a batch block execution with `409` until
  corrected. Existing source references are invalidated at preview and checked
  again at execution.
- `Category`, `Reference`, `FeeMinorUnits` and `TaxMinorUnits` are persisted and
  passed to created transactions. Blank fee and tax cells parse as zero.
  Non-zero fee or tax remains invalid until approved ledger mappings exist.
- Import row status `IMPORTED` means the row produced a transaction in
  `PENDING_APPROVAL`. It does not mean posted. The product terminology remains
  unconfirmed.
- Multipart upload uses ASP.NET Core antiforgery. `.DisableAntiforgery()` is
  not used.

## Historical correction — 2026-11-18

The original defect showed a local data-source label and a
`New transaction import` create label while `readOnly: true` suppressed the
create control. The test expected `source: 'local'`, encoding the mismatch.
The intermediate correction rendered the import as truthfully read-only.

`D-038` supersedes that intermediate product behavior. The current pipeline
above is the editable operational implementation required by the owner.

## Automated gate evidence

Current gate results are recorded in
`TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`. The original 2026-11-18 and
fresh audit figures remain historical evidence and do not describe the current
pipeline.

## Remaining dependencies

1. Approved fee and tax ledger mappings.
2. Confirmation of the product terminology for row status `IMPORTED`.
3. Finance-approved COA, tax, category and inter-branch mapping integration.
4. CI runtime evidence if CI is relied upon as the harness gate; local
   transaction and reporting runtime is PASS, bootstrap local runtime is
   BLOCKED, and production PostgreSQL behavior remains UNKNOWN.
5. A-03 migration, backup and rollback evidence.
6. Production CSRF/proxy/cookie/TLS and secret-store evidence.
7. Human or vision-capable review of the fresh `VISUAL_REVIEW_PACK_2026-11-28.md`.
8. Final independent evidence verification after the latest documentation, UI
   copy, screenshot and gate updates. The earlier `qa-engineer` and three
   additional read-only reviews are complete and preserved.

## Determination

**FAIL for final acceptance.** The local pipeline is implemented and tested,
but fee/tax mappings, terminology, Finance integration, production controls,
security evidence and visual review remain unmet.

Production acceptance remains **NO-GO**. No live Wakandi upload, template
download, import execution, financial posting or production migration was
performed for this reconciliation.

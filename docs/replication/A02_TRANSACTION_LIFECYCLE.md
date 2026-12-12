# A-02 — Transaction posting, approval and ledger

## Current status — 2026-11-28

AIMSCams Enterprise has a local transaction engine that creates drafts,
submits them for approval, enforces maker-checker, posts balanced journals,
updates ledger balances, records approvals and reversals, applies branch scope,
uses idempotency keys, writes audit events, and exposes reconciliation.
This is implementation and local verification evidence only. It is not business
acceptance, Finance mapping integration proof, or production readiness.

Authoritative decisions and evidence:

- Owner decision: `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md:26-34` and
  `BLOCKERS_AND_DECISIONS.md:92` (`D-034`).
- Reconciliation: `A02_A06_RULE_RECONCILIATION_2026-11-27.md`.
- Local gate evidence: `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`.
- Prior independent audit: `A02_A06_EVIDENCE_AUDIT_2026-11-27.md`. That audit
  predates the two-step reversal work and the PostgreSQL harness.
- Fresh independent review: `A02_A06_QA_REVIEW_2026-11-28.md`. The `qa-engineer`
  review found no contradiction in the nine review areas and retained FAIL for
  final acceptance and NO-GO production.
- Executed local PostgreSQL evidence: `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`.
- Additional read-only reviews: `INDEPENDENT_SECURITY_REVIEW_2026-11-28.md`,
  `PRODUCTION_READINESS_REVIEW_2026-11-28.md` and
  `FRONTEND_API_REVIEW_2026-11-28.md`.
- Fresh browser review pack: `VISUAL_REVIEW_PACK_2026-11-28.md`.

The 2026-11-18 acceptance run below remains historical baseline evidence.
It described a read-only presentation and must not be read as the current
implementation state.

## Status matrix

| Status | Result | Evidence |
|---|---|---|
| SOURCE VERIFIED | Partial — structure and owner requirement | Wakandi teller, requests, entries and ledger-entries evidence verifies labels, columns and form structure only. Live posting, approval, reversal, permission, calculation and persistence behavior are UNKNOWN. Owner requirement is VERIFIED in `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md:26-34`. |
| IMPLEMENTED | Yes for the implemented subset; partial against the full owner requirement | `backend/Transactions/TransactionPostingService.cs`, transaction models, migration, audit metadata, and transaction, journal and reconciliation routes in `backend/Program.cs`. Thresholds, exact fee/tax ledger policy, and live Finance mapping integration are not implemented. |
| AUTOMATED TESTED | Yes | Final complete backend suite passed 167/167 on 2026-11-28 after the duplicate-ledger guard. Focused backend reversal/lifecycle set passed 21/21 after the posted-approval conflict change. Focused Playwright passed 18/18 and the latest completed full Playwright run passed 224/224. Playwright is mock-based UI coverage; backend endpoint tests use an in-memory database and synthetic identity headers. |
| BROWSER VERIFIED | Yes, mock-based only | Playwright verifies UI workflow state and request shapes. It does not prove backend persistence, PostgreSQL behavior, production identity, ledger correctness or production security. |
| POSTGRESQL HARNESS | PASS locally for transaction and reporting; bootstrap BLOCKED locally; CI and production UNKNOWN | `backend.transaction.integration/` is wired into `.github/workflows/ci.yml`. Locked restore, whitespace check and Release build passed locally. The transaction and reporting harnesses were executed locally against isolated disposable PostgreSQL with exit 0; see `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`. The local bootstrap harness is blocked by its POSIX-only `pty.fork()` probe. No CI run result or production database evidence is claimed. |
| VISUALLY REVIEWED | No | A fresh 27-image desktop/320px mock-API pack was captured after the latest UI copy corrections and is recorded in `VISUAL_REVIEW_PACK_2026-11-28.md`. No human or vision-capable reviewer has approved it. |
| BUSINESS APPROVED | No | Owner requirement is approved, but exact thresholds, role authorization, reversal mapping, fee/tax policy and ledger policy remain open under `Q-009`. |
| PRODUCTION CONFIGURATION VERIFIED | No | Finance approval is recorded, but integration against approved COA, tax, category and inter-branch mappings is unproven. A-03 production migration, backup, rollback, CSRF/proxy/cookie/TLS and secret-store evidence remain open. |

## Implemented behavior

- API routes are registered in `backend/Program.cs`:
  - `GET /api/transactions/posting-options`
  - `POST /api/transactions`
  - `POST /api/transactions/{id:guid}/submit`
  - `POST /api/transactions/{id:guid}/approve`
  - `POST /api/transactions/{id:guid}/reject`
  - `POST /api/transactions/{id:guid}/reverse`
  - `GET /api/transactions`
  - `GET /api/transactions/requests`
  - `GET /api/accounting/journal-lines`
  - `GET /api/accounting/reconciliation`
- Create and approval require explicit active ledger IDs belonging to the
  institution. No transaction-type-to-ledger mapping is inferred.
- Posting writes a balanced journal and ledger balances in one transaction
  boundary. Journal lines are immutable records.
- Approval of an already-posted transaction returns `409 Conflict` before the
  self-approval guard.
- Reversal is a two-step workflow. The requester creates a pending reversal with
  `ReversalOfId` and becomes its maker. No journal or balance effect is written
  until approval. Approval denies the requester and the original maker and
  posts a mirrored transaction with `REVERSED` decision and audit events.
- Idempotency uses a request fingerprint plus a unique institution and
  idempotency key. Source references are unique per institution.
- `FinancialTransaction` and `LedgerBalance` use PostgreSQL `xmin` concurrency
  tokens.
- Reconciliation is institution-wide only.
- Transaction routes require both action permission and authorized branch
  scope, and fail closed when either cannot be established.

## Source-aligned headers

These source-aligned headers are preserved from the 2026-11-18 presentation
work. They are UI structure evidence only.

| Workspace | Headers implemented |
|---|---|
| Teller transactions | Transaction Id, Transaction Date, Transaction Type, Product Name, Client Name, Account Name, Account Number, Ledger, Debit (TSh minor units), Credit (TSh minor units), Balance (TSh minor units), Status |
| Online transactions | Creation Date, Client Name, Account Number, TransactionReferenceID, External Id, Payment Provider, Transaction Type, Status, Reconciled, Amount (TSh minor units) |
| All transactions | Date, Session Date, Member Name, Transaction Number, Account Number, Type, Amount (TSh minor units), Transaction Status, Transaction Reference ID, Product Name, Source, Comment, User |

## Remaining dependencies

1. Owner approval of exact thresholds, fee and ledger policy, and role-to-permission mapping.
2. Finance-approved COA, tax, category and inter-branch mapping integration and tests.
3. CI runtime evidence if CI is relied upon as the harness gate; local
   transaction and reporting runtime is PASS, bootstrap local runtime is
   BLOCKED, and production PostgreSQL behavior remains UNKNOWN.
4. A-03 production migration provenance, backup and rollback evidence.
5. Production CSRF origin, reverse-proxy, cookie, TLS and secret-store evidence.
6. Human or vision-capable review of the fresh `VISUAL_REVIEW_PACK_2026-11-28.md`.
7. Final independent evidence verification after the latest documentation, UI
   copy, screenshot and gate updates. The earlier `qa-engineer` and three
   additional read-only reviews are complete and preserved.

## Determination

**FAIL for final acceptance.** The implemented subset and local tests do not
satisfy the unresolved policy, Finance integration, production-control,
security-evidence and visual-review criteria.

Production acceptance remains **NO-GO**. No owner decision in this document
grants business acceptance, production deployment, or a live financial
transaction.

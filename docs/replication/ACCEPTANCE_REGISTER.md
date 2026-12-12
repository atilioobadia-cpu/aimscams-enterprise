# Acceptance register

Final acceptance closure run: 2026-11-18. Branch: `feature/staff-access`.
Original baseline: `b5c774e542796c011a29f201b66752be71f70d19`. Independent audit
baseline: `d55a38457ab1a40c1699e5db7aa73baef67c0f18`. Code remediation commit:
`092b731a158249b88063fef33212cd38575701a8`. The seven original commits were
preserved. Tested source-alignment, A-06, footer logo, CSRF, row-action menu,
pagination, CI security-gate and audit-remediation work are recorded as new
logical commits.

Owner directive recorded on 2026-11-27 in
`SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md`. That directive supplies owner decisions
for A-01 through A-06. It does not by itself convert functionality into
accepted or production-ready functionality.

A-02 and A-06 were subsequently implemented and locally tested on 2026-11-27.
Current evidence is recorded in
`TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`. That update does not convert
local implementation into business acceptance or production readiness.

"Verified" in this register means local evidence exists. It does not mean live,
business or production acceptance.

## Summary

| Id | Item | Initial status | Final status | Remaining dependency |
|---|---|---|---|---|
| A-01 | Password reset | Unverified | Owner accepted the configured OTP approach; live delivery not claimed | None for configuration acceptance; live evidence remains not claimed |
| A-02 | Transaction posting, approval and ledger | Unverified; no write endpoint | Implemented and locally tested; not business or production accepted | Approve exact financial policies (`Q-009`), Finance integration proof (`A-04`) and production controls |
| A-03 | Migration and recovery readiness | Production provenance, zero-state apply, backup/restore and rollback unverified | Recommended controls adopted; production still unverified | DBA sign-off and production apply/backup records |
| A-04 | Accounting comparison and sign-off | Owner sign-off missing | Finance approval recorded by owner; implementation integration testing required | Integration against approved COA, tax and inter-branch mappings |
| A-05 | Notification readiness | SMTP credentials, host, SMS provider and sender ID unverified | Deliberately deferred until near live operation | Revisit before applicable live release; no fabricated delivery evidence |
| A-06 | Transaction import mismatch | Open; source decision and new commit required | Editable operational import implemented and locally tested; not business or production accepted | Approved fee/tax mappings, approval-path evidence, A-03 production controls and production acceptance |

Owner decisions are recorded. A-02 and A-06 are implemented and locally tested,
but their detailed financial policies and production evidence are not accepted.
A-03 production controls are not satisfied, and A-04 integration is not yet
proven. No push, merge, deployment, live financial transaction, production
change or real customer notification was performed in this verification cycle.

## Status semantics used in this register

| Status | Meaning |
|---|---|
| SOURCE VERIFIED | Observed in the live Wakandi UI or message evidence. |
| IMPLEMENTED | Present in Enterprise source. |
| AUTOMATED TESTED | Covered by an automated test in the preserved logs. |
| BROWSER VERIFIED | Rendered and checked in a real browser session. |
| VISUALLY REVIEWED | Opened and inspected by a vision-capable reviewer. |
| BUSINESS APPROVED | Approved by the responsible business owner. |
| PRODUCTION CONFIGURATION VERIFIED | Confirmed in the production environment. |

These statuses are not interchangeable.

## A-01 — Password reset

- **Initial status:** Unverified.
- **Final status:** Owner accepted the configured OTP approach on 2026-11-27.
  Live and production delivery are not claimed.
- **Implementation:** `backend/Access/PasswordResetService.cs:34-171`,
  `backend/Program.cs:1260-1310`. Expiry, lockout, single-use grants, password
  validation and session revocation are implemented.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED yes; AUTOMATED TESTED
  yes; BROWSER VERIFIED synthetic only; VISUALLY REVIEWED no; BUSINESS APPROVED
  yes for the configured OTP approach; PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `A01_PASSWORD_RESET.md`; `tests/password-reset-flow.spec.ts`;
  `backend.tests/PasswordResetFlowTests.cs`;
  `evidence/acceptance-2026-11-18/logs/acceptance-tests.log`;
  `acceptance-backend-tests.log`;
  `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md`.
- **Remaining dependency:** None for configuration acceptance. Do not fabricate
  external mailbox delivery evidence or claim live verification that was not
  performed.

## A-02 — Transaction posting, approval and ledger

- **Initial status:** Unverified; no Enterprise transaction write endpoint.
- **Current status:** Implemented and locally tested; not business or production
  accepted. Owner approval of the requirement is not implementation evidence.
- **Implementation:** `backend/Transactions/TransactionPostingService.cs`,
  `backend/Transactions/TransactionModels.cs`, related migration and audit
  metadata, and transaction, journal and reconciliation routes in
  `backend/Program.cs`. The workflow creates drafts, submits for approval,
  enforces maker-checker, posts balanced journals, updates ledger balances,
  records approvals and reversals, applies branch scope, uses idempotency
  fingerprints, and writes audit events.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED yes for the
  implemented subset; AUTOMATED TESTED yes in 167 backend tests, 21 focused
  backend reversal/lifecycle tests, 18 focused Playwright tests and 224 full
  Playwright tests; POSTGRESQL HARNESS source and build VERIFIED, with local
  transaction and reporting runtime PASS against disposable PostgreSQL, local
  bootstrap BLOCKED, and CI/production runtime UNKNOWN; BROWSER VERIFIED for
  mock-based UI workflows, with backend behavior covered separately by
  in-memory endpoint tests; VISUALLY REVIEWED no; BUSINESS APPROVED yes for the
  requirement only, not for detailed threshold, fee or ledger policy (`Q-009`);
  PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`;
  `A02_A06_RULE_RECONCILIATION_2026-11-27.md`;
  `A02_A06_EVIDENCE_AUDIT_2026-11-27.md`; `A02_TRANSACTION_LIFECYCLE.md`;
  `tests/transactions-workflow.spec.ts`;
  `backend.tests/TransactionEndpointTests.cs`;
  `backend.tests/MigrationCoverageTests.cs`;
  `backend.transaction.integration/Program.cs`;
  `.github/workflows/ci.yml`;
  `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`;
  `VISUAL_REVIEW_PACK_2026-11-28.md`;
  `INDEPENDENT_SECURITY_REVIEW_2026-11-28.md`;
  `PRODUCTION_READINESS_REVIEW_2026-11-28.md`;
  `FRONTEND_API_REVIEW_2026-11-28.md`;
  `FINAL_EVIDENCE_VERIFICATION_2026-11-28.md`;
  `FINAL_EVIDENCE_VERIFICATION_ADDENDUM_2026-11-28.md`;
  `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md`.
- **Remaining dependency:** Approve exact threshold, fee, reversal and ledger
  policy details; integrate live Finance-approved COA, tax and inter-branch
  mappings; satisfy A-03 production controls; obtain production evidence and
  human visual review. Missing specific rules remain explicit open questions
  and must not be invented.

## A-03 — Database migration and recovery readiness

- **Initial status:** Production provenance, zero-state apply, backup/restore
  and rollback unverified.
- **Final status:** Recommended controls adopted by owner; production
  acceptance remains open.
- **Implementation:** 27 EF migrations from `20261114131310_InitialStaffIdentity`
  to `20261118094953_PasswordResetGrantConcurrency`; no pending model changes.
- **Verification:** SOURCE VERIFIED no; IMPLEMENTED yes; AUTOMATED TESTED yes;
  BROWSER VERIFIED not applicable; VISUALLY REVIEWED not applicable; BUSINESS
  APPROVED no; PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `A03_DATABASE_MIGRATION_READINESS.md`;
  `backend.tests/MigrationCoverageTests.cs:12-37`;
  `evidence/acceptance-2026-11-18/logs/audit-final-migration-recovery-verification.json`;
  `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md`.
  Latest rehearsal result: `27` migrations, `40` tables, matching schema
  fingerprint
  `64a5a8f8c1237a3fde01dad9c69aab87e0e65ebdfb0d36e8dd4d563e36672826`, restore
  match `True`.
- **Remaining dependency:** Production migration provenance and schema
  verification, backup evidence, restore rehearsal evidence, documented
  rollback, approved change window, named operational approver and DBA
  sign-off.

## A-04 — Accounting comparison and sign-off

- **Initial status:** Owner sign-off missing.
- **Final status:** Finance approval recorded by owner; implementation must use
  the approved configuration and be tested against it.
- **Implementation:** Source-aligned COA and entries headers, explicit
  `TSh minor units` labels, synthetic 11-row paginated COA and read endpoints
  for accounting configuration.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED partial; AUTOMATED
  TESTED presentation only; BROWSER VERIFIED presentation only; VISUALLY
  REVIEWED no; BUSINESS APPROVED yes for the live COA, tax and inter-branch
  configuration; PRODUCTION CONFIGURATION VERIFIED no for Enterprise
  integration.
- **Evidence:** `A04_ACCOUNTING_APPROVAL.md`;
  `evidence/acceptance-2026-11-18/coa-desktop.png`, `entries-desktop.png`;
  `evidence/acceptance-2026-11-18/logs/acceptance-tests.log`;
  `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md`.
- **Remaining dependency:** Integrate and test the approved COA, financial-year
  rules, category hierarchy, tax mappings and inter-branch ledger mappings in
  posting, balances, loans, savings, fees, general ledger, trial balance and
  financial statements. Do not bypass or replace an approved mapping.

## A-05 — Notification readiness

- **Initial status:** SMTP credentials, host confirmation, SMS provider and
  sender ID unverified.
- **Final status:** Deliberately deferred by owner until the system approaches
  live operation. Email implementation passes local tests; production delivery
  and SMS are not activated.
- **Implementation:** `IEmailSender`/`SmtpEmailSender` registered with fail-closed
  configuration and StartTLS. No SMS abstraction was invented.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED email only; AUTOMATED
  TESTED yes with fake sender; BROWSER VERIFIED no delivery; VISUALLY REVIEWED
  no; BUSINESS APPROVED yes for deliberate deferral; PRODUCTION CONFIGURATION
  VERIFIED no.
- **Evidence:** `A05_NOTIFICATION_READINESS.md`;
  `backend.tests/EmailSenderRegistrationTests.cs`;
  `backend.tests/SmtpEmailSenderTests.cs`;
  `evidence/acceptance-2026-11-18/logs/acceptance-nuget-vulnerabilities.log`,
  `acceptance-secret-scan.log`;
  `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md`.
- **Remaining dependency:** Before the applicable live release, document and
  verify SMTP host and credentials stored outside Git and chat, safe delivery
  test, TLS or StartTLS verification, SMS decision, provider and sender ID.
  Do not send real notifications before that authorization.

## A-06 — Transaction import mismatch

- **Initial status:** Open; source decision and new commit required.
- **Current status:** Editable operational import implemented and locally
  tested; not business or production accepted.
- **Implementation:** `backend/Transactions/TransactionImportService.cs`,
  import routes in `backend/Program.cs`, import persistence in the transaction
  migration, and `src/accounts/ImportWorkspace.tsx`. The workflow uploads real
  files, maps columns, previews rows, validates against active ledgers and
  existing source references, corrects and revalidates rows with `PATCH`, blocks
  duplicates, and executes valid rows through the same transaction engine.
  Execution creates transactions and submits them for approval; it does not post
  them directly.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED yes for the
  implemented subset; AUTOMATED TESTED yes in 167 backend tests, 21 focused
  backend reversal/lifecycle tests, 18 focused Playwright tests and 224 full
  Playwright tests; POSTGRESQL HARNESS source and build VERIFIED, with local
  transaction and reporting runtime PASS against disposable PostgreSQL, local
  bootstrap BLOCKED, and CI/production runtime UNKNOWN; BROWSER VERIFIED for
  mock-based UI workflows, with backend behavior covered separately by
  in-memory endpoint tests; VISUALLY REVIEWED no; BUSINESS APPROVED yes for the
  editable operational requirement only; PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`;
  `A02_A06_RULE_RECONCILIATION_2026-11-27.md`;
  `A02_A06_EVIDENCE_AUDIT_2026-11-27.md`; `A06_TRANSACTION_IMPORT.md`;
  `tests/import-workflow.spec.ts`;
  `backend.tests/TransactionEndpointTests.cs`;
  `backend.tests/CsrfTokenTests.cs`;
  `backend.transaction.integration/Program.cs`;
  `.github/workflows/ci.yml`;
  `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`;
  `VISUAL_REVIEW_PACK_2026-11-28.md`;
  `INDEPENDENT_SECURITY_REVIEW_2026-11-28.md`;
  `PRODUCTION_READINESS_REVIEW_2026-11-28.md`;
  `FRONTEND_API_REVIEW_2026-11-28.md`;
  `FINAL_EVIDENCE_VERIFICATION_2026-11-28.md`;
  `FINAL_EVIDENCE_VERIFICATION_ADDENDUM_2026-11-28.md`;
  `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md`.
- **Remaining dependency:** Obtain approved fee and tax ledger mappings for
  non-zero import values, confirm the product naming of row status `IMPORTED`,
  integrate live Finance-approved COA and branch mappings, satisfy A-03
  production controls, and obtain production evidence and human visual review.
  Imported financial transactions must continue to follow the same approved
  rules and posting path as other transactions.

## System-wide interaction and security additions

- **Status:** implemented and locally tested; not a new acceptance item and not
  production accepted.
- **Implementation:** shared `src/ui/RowActionsMenu.tsx` for multi-action data
  rows; shared page-size choices in `src/ui/Pagination.tsx`; ASP.NET Core CSRF
  token endpoint and unsafe-request middleware in `backend/Program.cs`; frontend
  `src/api/csrf.ts` helper; secret-pattern and NuGet advisory CI gates.
- **Verification:** 116/116 Playwright tests, including menu keyboard behavior,
  click-outside, Escape, per-row binding, item selection, all five page sizes,
  row/count updates and an axe check on an open menu; 114/114 Release backend
  tests, including five explicit CSRF and nine security-regression tests; 0
  secret-pattern findings in the fresh audit scan (316 files) or the
  post-reconciliation scan (321 files); no vulnerable npm or NuGet packages.
- **Evidence:** `tests/row-actions-and-pagination.spec.ts`,
  `backend.tests/CsrfTokenTests.cs`,
  `evidence/acceptance-2026-11-18/logs/audit-final-playwright.log`,
  `audit-constraints-backend-tests-release.log`, `audit-final-secret-scan.log`,
  `audit-final-advisories.log`, plus the preserved earlier logs
  `playwright-final-116.log`, `csrf-backend-tests.log`,
  `backend-tests-row-actions.log`, `secret-scan-final-staged.log`,
  `nuget-advisories-row-actions.log`, `ui-controls-capture.log` and
  `ui-controls/ui-controls-check.json`.
- **Remaining dependency:** production CSRF origin/cookie proof, human visual
  review of the historical 106-image evidence and the fresh 27-image
  `VISUAL_REVIEW_PACK_2026-11-28.md`, and the unchanged A-01 through A-06
  dependencies.

## Final determination

**NO-GO for production acceptance.** Owner decisions are recorded for A-01
through A-06. A-02 and A-06 are implemented and locally tested, but detailed
financial policy approval (`Q-009`), Finance integration proof (`A-04`), A-03
production controls, production evidence and human visual review remain open.
A-01 configuration is owner-accepted, and A-05 is deliberately deferred. The
current local implementation is recorded in
`TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`, the rule-by-rule disposition is
recorded in `A02_A06_RULE_RECONCILIATION_2026-11-27.md`, the prior independent
result is recorded in `A02_A06_EVIDENCE_AUDIT_2026-11-27.md`, and the fresh
`qa-engineer` result is recorded in `A02_A06_QA_REVIEW_2026-11-28.md`; none is
production acceptance. Local transaction and reporting harness runtime is PASS
against disposable PostgreSQL; bootstrap local runtime is BLOCKED, and CI and
production runtime are UNKNOWN (`POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`).
The fresh `qa-engineer` review found no contradiction in the nine review areas
and retained **FAIL for final acceptance** and **NO-GO** production. The
additional read-only reviews are recorded in
`INDEPENDENT_SECURITY_REVIEW_2026-11-28.md` (BLOCKED, no confirmed exploitable
endpoint authorization defect), `PRODUCTION_READINESS_REVIEW_2026-11-28.md`
(all production gates FAIL/BLOCKED/NOT RUN/UNKNOWN), and
`FRONTEND_API_REVIEW_2026-11-28.md` (PASS for the reviewed A-02/A-06 wiring
scope). The fresh mock-API visual evidence is recorded in
`VISUAL_REVIEW_PACK_2026-11-28.md` and remains unapproved by a human reviewer.
The final read-only evidence verification and follow-up addendum are recorded in
`FINAL_EVIDENCE_VERIFICATION_2026-11-28.md` and
`FINAL_EVIDENCE_VERIFICATION_ADDENDUM_2026-11-28.md`; they retained FAIL for
final acceptance and NO-GO production.

### Owner-directive classification addendum — 2026-11-28

`FINAL_PENDING_CLASSIFICATION_2026-11-28.md` classifies every remaining item
from the final package and the later owner directive. Technically controllable
work is recorded as `RESOLVED WITH EVIDENCE`, `IMPLEMENTED AND TESTED`, or
`TECHNICALLY VERIFIED`. Outstanding policy, platform evidence, DBA evidence,
CI observation, human review, and authorization remain in their respective open
classes with an owner, required question or evidence, and reason.

Supporting preparation records are
`APPROVAL_AUTHORITY_EVIDENCE_2026-11-28.md`,
`PRODUCTION_SECURITY_PREPARATION_2026-11-28.md`,
`MIGRATION_RECOVERY_PREPARATION_2026-11-28.md`,
`VISUAL_REVIEW_CHECKLIST_2026-11-28.md`, and
`NUMBERING_AND_COLLISION_EVIDENCE_2026-11-28.md`. The numbering harness rerun
returned `FORMAT_EXIT=0` and `HARNESS_EXIT=0` with ten PASS lines. The migration
figures of 27 and 40 in this register are the 2026-11-18 baseline; the current
tree has 32 migrations and the 2026-11-28 isolated restore comparison showed 51
tables. No production evidence, human visual approval, or new authorization was
created. The dispositions above are unchanged.

### Final remediation addendum — 2026-11-28

The preserved final browser rerun passed `224 passed (15.1m)` with
`FULL_PLAYWRIGHT_EXIT=0`, started `2026-11-28T12:13:46.1869501+03:00`, and
finished `2026-11-28T12:28:51.7274647+03:00`. Logs are in
`C:\Users\atili\AppData\Local\Temp\opencode\playwright-final-rerun-2026-11-28\`.
Intermittent local Vite proxy `ECONNREFUSED 127.0.0.1:5042` messages appeared
but did not fail tests.

An import fail-safe now rejects duplicate active ledger codes with the exact
message `Active ledger codes are configured more than once: 1000. Resolve the
configuration before importing.` Format checks, 167/167 backend tests and the
PostgreSQL transaction harness passed at `2026-11-28T12:12:27.3158908+03:00`
(`IMPORT_DUPLICATE_LEDGER_GUARD_2026-11-28.md`).

A concurrent-allocation check passed against isolated PostgreSQL at
`2026-11-28T12:16:34.9490471+03:00`. Eight simultaneous creations produced six
accepted numbers and two unique-constraint rejections with no duplicate
persisted number (`CONCURRENT_NUMBERING_EVIDENCE_2026-11-28.md`). Gapless
allocation and automatic retry are not implemented or claimed.

Source-level S/N continuity is recorded in
`SN_CONTINUITY_EVIDENCE_2026-11-28.md`. All identified registered list, import
and report surfaces use the leading S/N pattern or the documented Chart of
Accounts hierarchy exception. Pixel-level review remains `NOT RUN`.

The independent addendum QA findings are preserved in
`FINAL_ADDENDUM_QA_2026-11-28.md`. Its `FAIL`/`NO-GO` disposition was accepted,
not disputed. `FINAL_PENDING_CLASSIFICATION_2026-11-28.md` now maps owner labels
to evidence classes and governed outcomes, lists blockers and open questions
separately, and gives a precise question, owner and reason for each unresolved
item. The final diff inventory is `FINAL_DIFF_INVENTORY_2026-11-28.md`. A first
follow-up QA found residual vocabulary and count defects; the second follow-up,
`FINAL-REMEDIATION-QA-RECHECK-2026-11-28`, returned `PASS` for all five recheck
criteria with no remaining findings in scope.

These additions close locally controllable evidence gaps only. Final acceptance
remains **FAIL for final acceptance** and production remains **NO-GO**.

# Acceptance register

Final acceptance closure run: 2026-11-18. Branch: `feature/staff-access`.
Original baseline: `b5c774e542796c011a29f201b66752be71f70d19`. Independent audit
baseline: `d55a38457ab1a40c1699e5db7aa73baef67c0f18`. Code remediation commit:
`092b731a158249b88063fef33212cd38575701a8`. The seven original commits were
preserved. Tested source-alignment, A-06, footer logo, CSRF, row-action menu,
pagination, CI security-gate and audit-remediation work are recorded as new
logical commits.

"Verified" in this register means local evidence exists. It does not mean live,
business or production acceptance.

## Summary

| Id | Item | Initial status | Final status | Remaining dependency |
|---|---|---|---|---|
| A-01 | Password reset | Unverified | Open — implemented and tested locally; live/production unverified | Live endpoint evidence, real delivery, owner flow decision |
| A-02 | Transaction posting, approval and ledger | Unverified; no write endpoint | Open — source-aligned read-only presentation only | Source rules, finance approval, write implementation |
| A-03 | Migration and recovery readiness | Production provenance, zero-state apply, backup/restore and rollback unverified | Isolated rehearsal passes; production still unverified | DBA sign-off and production apply/backup records |
| A-04 | Accounting comparison and sign-off | Owner sign-off missing | Open — source-aligned structure only | Authoritative COA/rules and finance sign-off |
| A-05 | Notification readiness | SMTP credentials, host, SMS provider and sender ID unverified | Email implemented; production and SMS blocked | Approved host/credentials, delivery test, SMS decision |
| A-06 | Transaction import mismatch | Open; source decision and new commit required | Code fix implemented and tested; owner disposition open | Q-005 product decision |

No item is marked accepted. No push, merge, deployment, live financial
transaction, production change or real customer notification was performed.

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
- **Final status:** Open. Local implementation and synthetic tests pass; live
  and production verification remain absent.
- **Implementation:** `backend/Access/PasswordResetService.cs:34-171`,
  `backend/Program.cs:1260-1310`. Expiry, lockout, single-use grants, password
  validation and session revocation are implemented.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED yes; AUTOMATED TESTED
  yes; BROWSER VERIFIED synthetic only; VISUALLY REVIEWED no; BUSINESS APPROVED
  no; PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `A01_PASSWORD_RESET.md`; `tests/password-reset-flow.spec.ts`;
  `backend.tests/PasswordResetFlowTests.cs`;
  `evidence/acceptance-2026-11-18/logs/acceptance-tests.log`;
  `acceptance-backend-tests.log`.
- **Remaining dependency:** Authorised live `/start`, `/verify` and `/complete`
  capture, real delivery proof, session-revocation proof and owner decision on
  the phone/email versus Enterprise email-OTP mapping.

## A-02 — Transaction posting, approval and ledger

- **Initial status:** Unverified; no Enterprise transaction write endpoint.
- **Final status:** Open. Source-aligned presentation is implemented, but no
  financial lifecycle exists.
- **Implementation:** `src/ui/systemWorkspaces.tsx` exposes source-aligned
  headers and read-only transaction workspaces. No posting/approval endpoint,
  transaction entity, ledger write, journal, posting service or idempotency key
  exists in `backend/Program.cs`.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED partial; AUTOMATED
  TESTED presentation only; BROWSER VERIFIED presentation only; VISUALLY
  REVIEWED no; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `A02_TRANSACTION_LIFECYCLE.md`;
  `tests/system-workspaces.spec.ts:43-100`;
  `evidence/acceptance-2026-11-18/teller-desktop.png`, `online-desktop.png`;
  `evidence/acceptance-2026-11-18/logs/acceptance-tests.log`.
- **Remaining dependency:** Live posting/approval evidence and approved rules
  for maker-checker, thresholds, reversals, fees, balances, ledger mapping and
  audit before any write code is created.

## A-03 — Database migration and recovery readiness

- **Initial status:** Production provenance, zero-state apply, backup/restore
  and rollback unverified.
- **Final status:** Isolated rehearsal passes; production acceptance remains
  open.
- **Implementation:** 27 EF migrations from `20261114131310_InitialStaffIdentity`
  to `20261118094953_PasswordResetGrantConcurrency`; no pending model changes.
- **Verification:** SOURCE VERIFIED no; IMPLEMENTED yes; AUTOMATED TESTED yes;
  BROWSER VERIFIED not applicable; VISUALLY REVIEWED not applicable; BUSINESS
  APPROVED no; PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `A03_DATABASE_MIGRATION_READINESS.md`;
  `backend.tests/MigrationCoverageTests.cs:12-37`;
  `evidence/acceptance-2026-11-18/logs/audit-final-migration-recovery-verification.json`.
  Latest rehearsal result: `27` migrations, `40` tables, matching schema
  fingerprint
  `64a5a8f8c1237a3fde01dad9c69aab87e0e65ebdfb0d36e8dd4d563e36672826`, restore
  match `True`.
- **Remaining dependency:** Production apply/rollback records, backup evidence,
  approved recovery plan and DBA sign-off.

## A-04 — Accounting comparison and sign-off

- **Initial status:** Owner sign-off missing.
- **Final status:** Open. Page structure is source-aligned; data and rules are
  unapproved.
- **Implementation:** Source-aligned COA and entries headers, explicit
  `TSh minor units` labels, synthetic 11-row paginated COA and read endpoints
  for accounting configuration.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED partial; AUTOMATED
  TESTED presentation only; BROWSER VERIFIED presentation only; VISUALLY
  REVIEWED no; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `A04_ACCOUNTING_APPROVAL.md`;
  `evidence/acceptance-2026-11-18/coa-desktop.png`, `entries-desktop.png`;
  `evidence/acceptance-2026-11-18/logs/acceptance-tests.log`.
- **Remaining dependency:** Authoritative COA export, financial-year rules,
  category hierarchy, tax/inter-branch mappings, Q-004 decision and written
  finance sign-off.

## A-05 — Notification readiness

- **Initial status:** SMTP credentials, host confirmation, SMS provider and
  sender ID unverified.
- **Final status:** Open. Email implementation passes local tests; production
  and SMS are blocked.
- **Implementation:** `IEmailSender`/`SmtpEmailSender` registered with fail-closed
  configuration and StartTLS. No SMS abstraction was invented.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED email only; AUTOMATED
  TESTED yes with fake sender; BROWSER VERIFIED no delivery; VISUALLY REVIEWED
  no; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `A05_NOTIFICATION_READINESS.md`;
  `backend.tests/EmailSenderRegistrationTests.cs`;
  `backend.tests/SmtpEmailSenderTests.cs`;
  `evidence/acceptance-2026-11-18/logs/acceptance-nuget-vulnerabilities.log`,
  `acceptance-secret-scan.log`.
- **Remaining dependency:** Approved production SMTP host and credentials,
  TLS/delivery test, SMS provider/sender decision and deployment authorization.

## A-06 — Transaction import mismatch

- **Initial status:** Open; source decision and new commit required.
- **Final status:** Code fix implemented and tested; owner disposition open.
- **Implementation:** `transactionImport` uses `readOnlySource`, no longer has
  `newLabel: 'New transaction import'`, and remains `readOnly: true`.
- **Verification:** SOURCE VERIFIED partial; IMPLEMENTED yes; AUTOMATED TESTED
  yes; BROWSER VERIFIED yes; VISUALLY REVIEWED no; BUSINESS APPROVED no;
  PRODUCTION CONFIGURATION VERIFIED no.
- **Evidence:** `A06_TRANSACTION_IMPORT.md`;
  `tests/helpers/expectations.ts`;
  `tests/system-workspaces.spec.ts`;
  `evidence/acceptance-2026-11-18/import-desktop.jpeg`;
  `evidence/acceptance-2026-11-18/logs/acceptance-tests.log`.
- **Remaining dependency:** Owner decision on Q-005. No import pipeline was
  added.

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
  review of 106 images, and the unchanged A-01 through A-06 dependencies.

## Final determination

**NO-GO.** All six items require at least one of: live source evidence,
business approval, production configuration proof or human visual review. Only
the A-06 source-label defect and the source-aligned grid headers were safely
closed in code.

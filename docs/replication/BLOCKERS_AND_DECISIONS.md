# Blockers and decisions

## Blockers

| Id | Class | Description | Impact | Workaround / next step | Status |
|---|---|---|---|---|---|
| B-001 | A - external | Live Wakandi report subpages are not reachable from the sidebar directly; each hub must be opened to discover its report list. | Report inventory stays `unverified` until each hub is inspected. | Inspect hubs in Phase 11 order and record each report route in the tracker. | Open |
| B-002 | A - external | MSP regulatory taxonomy in source is synthetic; the published regulator code list is not available. | MSP returns cannot be certified. | Implement structure from source, mark output as requiring regulator confirmation. | Open |
| B-003 | A - external | No production SMS provider, sender ID, SMTP host confirmation or SMTP credentials were supplied. The committed SMTP host conflicts with this unresolved blocker. | Real email/SMS delivery cannot be verified, and production configuration is not accepted. | Keep notifications behind configuration; revisit before the applicable live release. Do not send real notifications without authorization. | A-05 deferred by owner |
| B-004 | D - dependency | Dashboard savings, PAR, cash-flow and arrears metrics need authoritative transaction, savings, arrears and classification data. Loan disbursement aggregates are now available from existing records. | Dashboard remains partial; 25 panels are explicitly unavailable. | Keep unsupported panels labelled with reasons; obtain owner definitions before adding further metrics. | Partially addressed |
| B-005 | C - technical | PostgreSQL scheduled task boot behaviour is unverified. | Database may not start after a machine restart. | Verify logon trigger and document manual start. | Open |
| B-006 | A - external | Live reset UI and mailbox evidence were observed, but no live `/start`, `/verify` or `/complete` network capture, real delivery, expiry/reuse proof or owner decision on the email-OTP mapping was obtained. | No live delivery or production claim is made for A-01. | Owner accepted the configured OTP approach. Do not fabricate mailbox or live evidence. | A-01 configuration accepted by owner; live evidence not claimed |
| B-007 | A - external | A local transaction engine, endpoints, journal, ledger balance updates, idempotency and audit now exist, but exact threshold, fee, reversal and ledger policy details still lack source or owner justification. | A-02 is locally implemented and tested but cannot be business accepted or used in production until the policy gap is closed. | Resolve `Q-009` from authoritative source or owner decision; integrate Finance-approved mappings and complete A-03/A-04 evidence. | A-02 local implementation complete; policy approval open |
| B-008 | A - external | Isolated zero-state migration, backup and restore rehearsal passed (latest run: 27 migrations through `PasswordResetGrantConcurrency`, 40 tables, matching fingerprint), but production migration provenance and DBA sign-off are unavailable. | A-03 cannot be marked production verified. | Retain adopted controls; obtain production apply/rollback records, backup evidence, change window, named approver and DBA sign-off. | A-03 controls adopted; production open |
| B-009 | A - external | Enterprise integration against the live COA, financial-year rules, category hierarchy and tax/inter-branch mappings has not been proven. Page structure was verified only. | A-04 implementation cannot be certified yet. | Use Finance-approved configuration as authoritative; integrate and test without bypassing or replacing mappings. | A-04 Finance approval recorded; integration open |
| B-010 | A - external | Editable import now uploads and parses real files, previews, validates, corrects rows, blocks duplicates and submits valid rows through the transaction engine. Non-zero fee and tax values still require approved ledger mappings. | A-06 is locally implemented and tested, but business terms and production evidence remain open. | Obtain approved fee/tax mappings, confirm `IMPORTED` row terminology, integrate Finance-approved configuration, and complete production controls. | A-06 local implementation complete; acceptance open |
| B-011 | C - capability | No vision-capable reviewer inspected the historical PNG images or the fresh 27-image `VISUAL_REVIEW_PACK_2026-11-28.md`. | Captured screenshots cannot honestly be marked visually reviewed or accepted. | Obtain human or vision-capable review of all captured images, including the fresh pack produced after the latest UI copy corrections. | Final acceptance open |
| B-012 | P0 - design | Branch scope was not enforced at the 2026-11-18 audit baseline. Transaction, import, journal-line and reconciliation paths now use `BranchScope`, but other endpoints still need the same treatment. | Institution isolation is not sufficient where branch restrictions are required. | Extend endpoint-level scope enforcement system-wide and approve the behavior for resources without `BranchId`. | Partially addressed for A-02/A-06; system-wide open |
| B-013 | P1 - design | Session lock and step-up reauthentication states are unreachable; endpoints return 400 and the overlay is not mounted. | Documented lock/reauth behavior is not available. | Owner approval of policy, then state-machine and UI implementation. | Open |
| B-014 | P1 - financial | Loan application approval has no transition whitelist, requester identity, self-approval guard or audit event. | Approval can be applied outside the documented financial workflow. | Approve exact states and requester rules, then implement and test. | Open |
| B-015 | P2 - API | Charges bind to the first loan product because no product ID is posted; loan application create can persist empty foreign keys. | Data integrity and product-rule correctness are unverified. | Decide request fields and server-side validation, then implement. | Open |
| B-016 | P2 - audit | Password reset and several mutation paths do not emit complete audit events; OTP resend allows earlier codes to remain valid. | Auditability and one-time-code semantics are incomplete. | Approve audit and resend rules, then implement and test. | Open |
| B-017 | P1 - evidence | Production CSRF origin/proxy/cookie behavior, secret store and TLS chain remain unverified. Transaction and import upload CSRF paths are locally tested; an independent read-only security review is recorded in `INDEPENDENT_SECURITY_REVIEW_2026-11-28.md`. | Local CSRF tests and source review are not production security proof. | Supply production security evidence using the full requested matrix and obtain independent review of the actual deployed evidence. | Open; independent review BLOCKED for final acceptance |
| B-018 | P1 - product | 96 of 127 source inventory routes have no registered Enterprise route or test; major workflows remain absent or read-only. | Page-level parity and workflow acceptance cannot be claimed. | Supply source evidence and product decisions; extend implementation in phases. | Open |

## Verification update — 2026-11-28

Local A-02 and A-06 implementation evidence is recorded in
`TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`. Rule-by-rule reconciliation is
recorded in `A02_A06_RULE_RECONCILIATION_2026-11-27.md`. The focused backend
reversal/lifecycle set passed 21/21, the final complete backend suite passed 167/167 after the duplicate-ledger guard
on 2026-11-28, focused Playwright passed 18/18, and the preserved final full
Playwright rerun passed 224/224 (15.1m). Migration model drift was absent; whitespace,
Release builds, NuGet advisories, frontend lint and build, npm audit and secret
scan passed. Playwright results are mock-based UI workflow coverage; backend
endpoint tests use an in-memory database and synthetic identity headers.

The PostgreSQL transaction harness is implemented in
`backend.transaction.integration/` and wired into `.github/workflows/ci.yml`.
Its locked restore, whitespace check and Release build passed locally. The
transaction and reporting harnesses were subsequently executed against isolated
disposable PostgreSQL and exited 0, with exact commands, outputs and exit codes
recorded in `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`. The local bootstrap
harness remains BLOCKED by its POSIX-only `pty.fork()` probe; CI runtime for any
harness and production PostgreSQL behavior remain UNKNOWN.

The prior independent read-only audit is recorded in
`A02_A06_EVIDENCE_AUDIT_2026-11-27.md` and predates the two-step reversal and
harness work. The fresh `qa-engineer` review is recorded in
`A02_A06_QA_REVIEW_2026-11-28.md` and found no contradiction in the nine review
areas while retaining **FAIL for final acceptance** and **NO-GO** production.
Three further read-only reviews are recorded in
`INDEPENDENT_SECURITY_REVIEW_2026-11-28.md`,
`PRODUCTION_READINESS_REVIEW_2026-11-28.md` and
`FRONTEND_API_REVIEW_2026-11-28.md`. None ran tests, accessed production or
authorized acceptance. A fresh 27-image desktop/320px mock-API visual review
pack was captured after the latest UI copy corrections and is recorded in
`VISUAL_REVIEW_PACK_2026-11-28.md`; it is browser evidence only and has not been
visually approved. This update changes local implementation evidence only. It
does not close `Q-009`, approve financial policy, prove production mappings,
authorize deployment, or change the `NO-GO` production determination.

## Owner-directive preparation — 2026-11-28

Further read-only preparation was completed under the System Owner directive:

- `APPROVAL_AUTHORITY_EVIDENCE_2026-11-28.md` confirms that no authoritative
  A-02/A-04 threshold, escalation band, role-to-band, or reversal-role mapping
  exists. `Q-009` stays open and no source default was copied.
- `PRODUCTION_SECURITY_PREPARATION_2026-11-28.md` separates local CSRF/session
  evidence from missing production proxy, TLS, secret-store, monitoring, and
  audit-immutability evidence.
- `MIGRATION_RECOVERY_PREPARATION_2026-11-28.md` records 32 current migrations,
  all with `Down` methods, and a disposable restore comparison matching counts
  and normalized schema SQL. Production migration and recovery readiness remain
  `EXTERNAL EVIDENCE REQUIRED`.
- `VISUAL_REVIEW_CHECKLIST_2026-11-28.md` prepares the 27-image pack with exact
  manifest entries and hashes. Human visual review remains `NOT RUN`.
- `NUMBERING_AND_COLLISION_EVIDENCE_2026-11-28.md` records sequential numbering,
  unique indexes, and direct duplicate-number rejection in isolated PostgreSQL.
  The simultaneous allocation race was later verified locally in
  `CONCURRENT_NUMBERING_EVIDENCE_2026-11-28.md`; gapless allocation and automatic
  retry remain undecided.
- `FINAL_PENDING_CLASSIFICATION_2026-11-28.md` classifies every remaining item
  with its owner, required evidence, and reason. Nothing in that matrix approves
  policy, production readiness, human review, or deployment.

The earlier figures of 27 migrations and 40 tables in B-008 and the 2026-11-18
readiness record are historical. The current uncommitted tree has 32 migrations,
and the 2026-11-28 disposable restore schema had 51 tables. Final acceptance
remains `FAIL` and production remains `NO-GO`.

Implementation records, not owner approvals:

- Transaction creation requires explicit balanced ledger lines, active ledgers,
  source reference, value date and currency. No transaction-type-to-ledger
  mapping is inferred.
- Import execution creates transactions and submits them for approval; it does
  not post them.
- Import row status `IMPORTED` means a transaction was created and submitted for
  approval, not posted.
- Non-zero fee and tax import values remain invalid until approved ledger
  mappings exist.
- Branch scope is enforced on transaction, import, journal-line and
  reconciliation paths.

## Decisions

| Id | Decision | Reason | Date |
|---|---|---|---|
| D-001 | Live Wakandi routes are canonical in Enterprise (`/account/loan`, `/settings/branch`). | Live behaviour is the primary reference; clone route names are inventory keys only. | 2026-11-17 |
| D-002 | The original AIMSCams repository is read-only reference. | Project constraints forbid changing it. | 2026-11-17 |
| D-003 | Money is stored and transported in integer minor units. | Prevents rounding drift and matches both source systems. | 2026-11-17 |
| D-004 | Permissions are enforced by the API from `RoleAccessGrants`; the UI only hides what the API rejects. | A hidden control is not a security control. | 2026-11-17 |
| D-005 | Financial rules are ported from source logic files with their tests; no rule is invented. | Regulatory and audit correctness. | 2026-11-17 |
| D-006 | No page is marked complete without live inspection evidence and Playwright coverage. | The user's no-skip rule. | 2026-11-17 |
| D-007 | Unimplemented navigation entries stay visible but disabled and are never routed to placeholder pages. | Honest status; no fake screens. | 2026-11-17 |
| D-008 | A small in-repo router (`src/routing/router.tsx`) is used instead of adding `react-router-dom`. | One dependency fewer, and the routing surface needed here is history push/replace plus links. | 2026-11-17 |
| D-009 | A `planned` route answers with a "Page not available" panel, not an empty page or mock data. | A placeholder page would be counted as done work; a clear message is honest. | 2026-11-17 |
| D-010 | Permission filtering hides only `ready` routes. `planned` routes stay visible so the gap to the source system remains visible. | Hiding an unimplemented page would misrepresent progress. | 2026-11-17 |
| D-011 | The seven original commits remain untouched; tested acceptance fixes are added as new logical commits rather than amends or rewrites. | The user required preservation of the seven commits and no history rewrite. | 2026-11-18 |
| D-012 | No preserved development, test or isolated server database was changed during the final audit; disposable verification databases were used and removed. | The preserved databases and their data had to remain untouched. | 2026-11-18 |
| D-013 | Screenshots are recorded as captured and technically checked, not visually reviewed. | No vision-capable reviewer inspected the images; claiming otherwise would be false. | 2026-11-18 |
| D-014 | Final push recommendation was NO-GO until A-01 through A-06 were closed. Superseded only for commit `ca44344` by owner directive `D-032`; production acceptance remains NO-GO. | External evidence, owner approval and source-code decisions were outstanding when recorded. The owner later authorized a narrow commit-specific push and fast-forward. | 2026-11-18; superseded 2026-11-27 |
| D-015 | Replace the sidebar footer words with the existing MFSL logo and commit the change separately. | The user requested the replacement, the seven-commit boundary stayed intact, and the change passed the full frontend gate and browser checks before its separate commit. | 2026-11-18 |
| D-016 | Rendered `transactionImport` as a read-only workspace and removed the create label as an intermediate honesty fix. Superseded as final product behavior by `D-038`. | No source import endpoint or pipeline existed at the time; implying an editable import would have been false. The owner later required editable operational import. | 2026-11-18; superseded 2026-11-27 |
| D-017 | Use source-aligned grid headers and `TSh minor units` amount labels for accounting and transaction workspaces. | Page structure came from live Wakandi; integer minor units must remain explicit. | 2026-11-18 |
| D-018 | Treat the isolated migration/backup/restore rehearsal as implementation evidence only, not production acceptance. | A passing local rehearsal does not establish production provenance or DBA approval. | 2026-11-18 |
| D-019 | Use one shared three-dot `RowActionsMenu` for all multi-action data rows and expose page sizes `10, 20, 50, 100, 500` with default 10. | The user requested one interaction pattern across the system and explicit pagination choices; shared controls make keyboard behavior and regression coverage consistent. | 2026-11-18 |
| D-020 | Enforce ASP.NET Core antiforgery tokens on unsafe cookie-authenticated `/api` requests and keep anonymous reset/login endpoints outside the middleware. | Cookie SameSite is defense in depth, not a complete CSRF control; anonymous flows must remain available while authenticated state-changing requests are protected. | 2026-11-18 |
| D-021 | Add secret-pattern and NuGet advisory checks to CI while recording that they are point-in-time gates. | The earlier gates covered npm advisories only; the added checks strengthen coverage without claiming a complete supply-chain audit. | 2026-11-18 |
| D-022 | Enforce persisted grants and institution ownership on `/api/loans`; ignore caller-supplied institution IDs. | Anonymous/header-only identities and caller-controlled institution IDs were an authorization defect. | 2026-11-18 |
| D-023 | Require `loans.create` for loan-application create and `loans.approve` for reject. | Read/edit permissions are not sufficient for creation or approval-like actions. | 2026-11-18 |
| D-024 | Use an injected `TimeProvider` for OTP expiry and state five minutes in email copy. | Issuance and verification must use one clock; copy must match `EmailChallenge.cs`. The business expiry rule still needs owner confirmation. | 2026-11-18 |
| D-025 | Make `PasswordResetGrant.Version` an EF concurrency token and fail closed on stale completion. | Concurrent single-use grant consumption must not report success twice. | 2026-11-18 |
| D-026 | Keep private deep-audit notes under gitignored `docs/local/`; commit only shareable acceptance records. | Project constraints forbid committing private audit evidence. | 2026-11-18 |
| D-027 | Record screenshot technical verification separately from visual review. | File readability and hashes do not establish visual acceptance. | 2026-11-18 |
| D-028 | Drive Dashboard Overview, Members and Loans only from `GET /api/dashboard/reports`; remove every user-facing synthetic value, filter and note. | The user rejected visual-only demo data and required charts to reflect the database. | 2026-11-18 |
| D-029 | Return explicit `unavailable` reasons for Dashboard panels whose authoritative data or business definition is absent, instead of approximating them. | No arrears, savings, PAR, collections, churn or provisioning rule may be invented. | 2026-11-18 |
| D-030 | Approve a narrow exception to source `D-014` for task `AIMSCAMS-ENTERPRISE-CONFIG-SEED-2026-11-26-01`: seed the exact owner-authored staging/testing setup values from the verified manifest, including tenant-associated GL labels such as `1001 Wakandi` and `5501 Wakandi Fees`. | The owner confirmed these values were generated for AIMSCams staging/testing, not copied from live Wakandi records, and required exact values for Enterprise seeding. `D-014` remains in force for all personal, member, staff, tenant, balance, transaction and other business data. | 2026-11-26 |
| D-031 | Source `Outstanding loan principal` and `Principal in arrears` from the current `LoanAccount.Balance` of accounts in the granted institution and the same filtered client scope as `clientsWithOverdueLoanAccounts`, with arrears limited to `OverdueDays > 0`; render `loanDisbursementTrends` as a full-width line panel with concise no-trend/no-chart statuses. | The owner approved this narrow current-balance basis for these two KPIs only. PAR, historical principal-at-risk, transaction posting, new balance fields, schema changes and loan write-path changes remain out of scope under D-028 and D-029. | 2026-11-26 |
| D-032 | Record the System Owner directive of 2026-11-27 and supersede D-014 only for the controlled push of exact commit `ca44344034335da2b0aca7aa2eddf2033884fe79` and fast-forward of `develop`, subject to the owner's checks. | The owner gave narrow written authorization for that commit and branch operation. It is not blanket authorization, deployment approval, or production acceptance. Owner approval of a requirement is not implementation, test, acceptance or production readiness. | 2026-11-27 |
| D-033 | A-01: accept the configured OTP mechanism as the intended approved mechanism. | The owner confirmed the existing configured OTP approach is approved. Do not introduce a different mechanism or fabricate live mailbox delivery evidence. | 2026-11-27 |
| D-034 | A-02: transaction posting, approval and ledger are mandatory core functionality and must be implemented. | A read-only transaction module is not acceptable. Implementation must use approved business rules and configurations; missing rules remain explicit open questions. | 2026-11-27 |
| D-035 | A-03: adopt the recommended migration and recovery controls. | Production migration provenance, backup and restore evidence, rollback, change window, named approver and DBA sign-off remain required. An isolated rehearsal is not production acceptance. | 2026-11-27 |
| D-036 | A-04: treat the live Finance-approved COA, tax mappings and inter-branch ledger configurations as authoritative for implementation. | The owner recorded Finance approval. Integration must be tested against those mappings; do not substitute synthetic configurations or bypass mappings. | 2026-11-27 |
| D-037 | A-05: deliberately defer production notification activation until the system approaches live operation. | Notifications must not block core implementation. Preserve the architecture, keep configuration separate, document remaining SMTP, TLS and SMS requirements, and do not send real notifications without authorization. | 2026-11-27 |
| D-038 | A-06: transaction import must become editable and operational; D-016 is superseded as final product behavior. | The owner requires upload and format validation, preview, mapping, data validation, duplicate detection, authorization, persistence, error reporting, audit, idempotency and reconciliation. Imported financial transactions must follow the same approved rules and posting path as other transactions. | 2026-11-27 |

## Open questions for the owner

| Id | Question | Needed for |
|---|---|---|
| Q-001 | Which MSP returns are mandatory for MFSL, and is the published code list available? | Phase 11 MSP reports |
| Q-002 | Which SMS provider and sender ID should production use? | Phase 8 |
| Q-003 | Are source policy defaults (interest, fees, penalties) final for MFSL? | Phase 1 and 4 |
| Q-004 | Answered by D-036: use the live Finance-approved COA as authoritative. Enterprise integration against it still requires testing. | Phase 6 |
| Q-005 | Answered by D-038: transaction import must become editable and operational. A local pipeline now exists; approval of fee/tax mappings and production acceptance remain open. | A-06 business and production acceptance |
| Q-006 | Deferred by D-037. Production SMTP host and credentials must be confirmed before the applicable live release; no delivery claim is made now. | A-05 later live release |
| Q-007 | Who will perform the human visual review of the historical PNG evidence and the fresh 27-image pack in `VISUAL_REVIEW_PACK_2026-11-28.md`? | Final acceptance |
| Q-008 | Who will supply production migration/backup records and DBA sign-off? | A-03 closure |
| Q-009 | D-034 makes A-02 mandatory and D-036 records Finance approval. The implementation uses explicit ledger selections, balanced debit/credit lines, maker-checker guards, idempotency and audited reversals, but exact threshold, fee, reversal and ledger policy details still need authoritative source or owner justification. No product-to-ledger mapping was invented. | A-02/A-04 business approval |
| Q-010 | `access-rules.md` resolves A-02/A-06 behavior: both action permission and authorized branch scope are required, institution-wide access must be explicit, and access is denied when permission or scope cannot be established. The system-wide rule for other resources without `BranchId` still needs approval. | B-012 system-wide closure |
| Q-011 | What are the lock duration, reauthentication trigger and required UI behavior? | B-013 closure |
| Q-012 | What exact loan-application states, transition guards and self-approval rule apply? | B-014 closure |
| Q-013 | Which loan product ID must a charge reference, and which foreign keys are mandatory for loan applications? | B-015 closure |
| Q-014 | Which audit events are mandatory for reset, approval and other mutations, and must OTP resend invalidate prior codes? | B-016 closure |
| Q-015 | Who provides production CSRF/proxy/cookie, secret-store and TLS evidence? | B-017 closure |

## Final classification addendum — 2026-11-28

`FINAL_PENDING_CLASSIFICATION_2026-11-28.md` is the authoritative final matrix
for the items in this file. It gives each blocker and open question a separate
row, an owner-directed category, a governed evidence class, a governed outcome,
a precise question or evidence requirement, an owner and a reason for remaining
open.

Locally controlled additions recorded after the blocker table are:

- an import fail-safe against duplicate active ledger codes, with local tests
  and PostgreSQL evidence in `IMPORT_DUPLICATE_LEDGER_GUARD_2026-11-28.md`;
- a high-concurrency transaction-number allocation check in
  `CONCURRENT_NUMBERING_EVIDENCE_2026-11-28.md`, which proves no duplicate
  accepted number but does not decide gapless or retry behavior;
- route-level S/N continuity source evidence in
  `SN_CONTINUITY_EVIDENCE_2026-11-28.md`, with pixel review still required;
- Finance configuration and `IMPORTED` semantics discovery in
  `FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md`;
- independent QA remediation in `FINAL_ADDENDUM_QA_2026-11-28.md`, including a
  second read-only recheck that returned `PASS` for documentation and evidence
  consistency only.

No blocker in this file is closed by these additions unless its own evidence
requirement is satisfied. No production, human-review, finance-policy or
deployment authorization was created. Final acceptance remains **FAIL for final
acceptance** and production remains **NO-GO**.

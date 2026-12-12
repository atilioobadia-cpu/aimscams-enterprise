# Independent audit and GO/NO-GO report

Audit date: 2026-11-18. Branch: `feature/staff-access`. Code remediation commit:
`092b731a158249b88063fef33212cd38575701a8`. Dashboard implementation commit:
`9f0c7bf291c7d8a33fa8452b1dd5d253656d7114`. Baseline before this audit cycle:
`d55a38457ab1a40c1699e5db7aa73baef67c0f18`. This is the authoritative A–O
closure report. Earlier acceptance reports remain preserved as historical
evidence.

## Current status note — 2026-11-28

This audit report is a historical 2026-11-18 baseline. Its findings that A-02
had no transaction write path, A-06 was read-only, and branch scope was not
enforced were true for that baseline. Local A-02 transaction processing and
A-06 editable import are now implemented and tested, and branch scope is
enforced on those paths and on journal-line and reconciliation reads. Current
evidence is in `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`; rule-level
disposition is in `A02_A06_RULE_RECONCILIATION_2026-11-27.md`; and current status
is in `ACCEPTANCE_REGISTER.md`. The fresh independent `qa-engineer` result is in
`A02_A06_QA_REVIEW_2026-11-28.md`; it found no contradiction in the nine review
areas and retained FAIL for final acceptance. Three further read-only reviews
are recorded in `INDEPENDENT_SECURITY_REVIEW_2026-11-28.md`,
`PRODUCTION_READINESS_REVIEW_2026-11-28.md` and
`FRONTEND_API_REVIEW_2026-11-28.md`. Local transaction and reporting PostgreSQL
harness runtime is PASS against a disposable database
(`POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`); bootstrap is BLOCKED locally, and
CI and production runtime are UNKNOWN. A fresh 27-image mock-API browser pack is
recorded in `VISUAL_REVIEW_PACK_2026-11-28.md` and remains visually unapproved.
Production acceptance remains `NO-GO`, and the remaining policy, integration,
production evidence and system-wide scope work is recorded in
`BLOCKERS_AND_DECISIONS.md`.

## A. Executive decision

**NO-GO.**

All locally resolvable defects found in this audit cycle are fixed and covered
by regression tests, and all locally runnable gates pass on the current tree.
The decision is still NO-GO because live source evidence, approved financial and
security rules, production configuration proof, owner decisions and human visual
review do not exist. No push, merge, deployment, publication, production change,
real financial transaction or real notification was performed.

The locally fixed items are: institution-scoped loan authorization and
permission checks; loan-application create/reject permissions; deterministic OTP
expiry; password-reset grant concurrency; five-minute OTP copy; the
acceptance-document accuracy defects; and removal of all user-facing synthetic
Dashboard values, filters, notes and chart data. The Dashboard now reads a
validated database-backed report. A real signed-in request against a disposable
database matched independent SQL for 8/8 metrics and 5/5 charts. The remaining
defects need business or architecture decisions and are listed in sections H,
I and L.

## B. Architecture and status

The system is a React/TypeScript frontend with a minimal ASP.NET Core 10 API,
EF Core/PostgreSQL persistence, ASP.NET Core Identity, ASP.NET Core antiforgery,
and Playwright browser coverage. At the historical audit baseline, financial
write behavior was deliberately absent and transaction workspaces were read-only.
Later owner-directed work added the A-02/A-06 local implementation described in
`A02_TRANSACTION_LIFECYCLE.md` and `A06_TRANSACTION_IMPORT.md`.

| Layer | Current state | Acceptance status |
|---|---|---|
| Frontend | 37 top-level routes, 4 audited child routes, shared shell, grids, forms, row-action menus and pagination. Dashboard views render only validated report data. | Locally verified; visual acceptance absent. |
| API | Cookie authentication, MFA-assured fallback policy, role grants, institution scoping, CSRF middleware, reset, OTP and dashboard report endpoints. | Locally verified; production proof absent. |
| Domain and persistence | 27 EF migrations, 40 application tables, integer minor units for money. | Isolated rehearsal passes; production provenance absent. |
| Integrations | Fail-closed `SmtpEmailSender`; no SMS provider invented. | Production host, credentials, delivery and SMS decision absent. |
| Financial lifecycle | Historical baseline had no posting, approval, reversal, journal or ledger-write implementation; later local implementation exists with synthetic PostgreSQL evidence. | Cannot be accepted without approved rules and production evidence. |
| CI/CD | GitHub Actions workflow reviewed; local equivalents pass. | Remote CI unverified until push is explicitly authorized. |

## C. Acceptance register A-01 through A-06

| Id | Status | Local evidence | Remaining dependency |
|---|---|---|---|
| A-01 password reset | Open | Reset endpoints, expiry, lockout, single-use grants, password validation, session revocation, deterministic clock and concurrency guard are implemented. Synthetic frontend and backend tests pass. | Authorised live `/start`, `/verify`, `/complete` capture; real delivery and session-revocation proof; owner decision on phone/email versus Enterprise email OTP; production SMTP proof. |
| A-02 transaction lifecycle | Open; local implementation and harness PASS | Source-aligned presentation plus local posting, approval, reversal, journal, ledger, idempotency, audit and branch-scope implementation. | Approved maker-checker, threshold, reversal, fee, balance and ledger rules; Finance integration; CI/production evidence; human visual review. |
| A-03 database and recovery | Open | 27 migrations, no pending model changes, isolated migrate/backup/restore rehearsal passes with matching fingerprint. | Production migration provenance, backup records, rollback plan, change window and DBA sign-off. |
| A-04 accounting approval | Open | Source-aligned COA/entries headers and explicit minor-unit labels; synthetic read-only data. | Authoritative COA, financial-year/category/tax/inter-branch rules, Q-004 decision and finance sign-off. |
| A-05 notification readiness | Open | Email abstraction and fail-closed SMTP sender; fake sender in tests; no invented SMS. | Approved host/port, secret-store credentials, safe delivery test, TLS proof and SMS decision. |
| A-06 transaction import | Open; local editable implementation | Real upload, preview, correction, duplicate blocking and execution through A-02 as `PENDING_APPROVAL`; no direct posting. | Fee/tax mappings, `IMPORTED` terminology, Finance integration, CI/production evidence and human visual review. |

No item is marked accepted. Status semantics remain those in
`ACCEPTANCE_REGISTER.md`: local implementation, automated testing, browser
verification, visual review, business approval and production configuration are
separate statuses.

## D. Page-by-page status

- 37 top-level routes and 4 audited product-form child routes were rendered at
  1440px and 320px. All 82 route results matched the expected `h1` and active
  navigation item, with no denied routes, unavailable routes, document-level
  horizontal overflow, console errors, page errors, failed requests or HTTP 400+
  responses.
- 31 mobile routes required horizontal scrolling inside table containers. The
  controls were reachable inside `overflow-x: auto` and not clipped.
- Source-aligned headers were applied to chart of accounts, entries, teller,
  online and all-transaction workspaces. At the historical baseline, transaction
  import was labeled synthetic read-only; the later owner-directed implementation
  is editable and recorded in `A06_TRANSACTION_IMPORT.md`.
- A source-inventory comparison found 96 of 127 source routes with no registered
  Enterprise route or test. Large areas remain absent or read-only: report hubs
  and subreports, message/campaign flows, import pipelines, KYC document flows,
  loan schedules, teller sessions/requests, and real accounting or transaction
  posting.
- Dashboard Overview, Members and Loans now render only values returned by
  `GET /api/dashboard/reports`. The old synthetic cards, filters, progress bars,
  notes and chart data were removed. Eight metrics and five charts are backed by
  scoped database aggregates; 25 unsupported panels show explicit reasons.
  Real-session comparison against a disposable database matched direct SQL for
  every supported measure. Owner definitions, filter behavior and human visual
  review remain open.
- `PAGE_BY_PAGE_TRACKER.md`, `PAGE_INSPECTION_EVIDENCE.md` and
  `IMPLEMENTATION_GAP_ANALYSIS.md` retain the route-by-route record. Visually
  complete screens are not treated as functionally complete.

## E. Frontend

Fresh gates passed: lint checked 89 files with no warnings or errors; TypeScript
and Vite built 2150 modules; Playwright passed 120/120 on desktop and 320px
Chromium; `npm audit --audit-level=high` found 0 vulnerabilities; `npm ci
--ignore-scripts` restored 78 packages with 0 vulnerabilities. The dashboard
suite covers real report rendering, zero scope, unsupported panels, malformed
and inconsistent responses, denial, profile behavior and accessibility.

Shared controls are in place: one accessible three-dot `RowActionsMenu` for
multi-action rows and `PAGE_SIZE_OPTIONS = [10, 20, 50, 100, 500]` with default
10. Captured synthetic-data checks recorded a 184 x 100 px open menu inside both
viewports, three items, no console/page errors, and page size `500` with 12 rows
visible.

The simplification lane found no P0/P1 frontend defects. P2/P3 backlog items
remain: repeated fetch/abort/error logic across 15+ components, file-wide
`any` suppression in `ProductsPage.tsx`, dead or unwired modules, one-off
diagnostic scripts, near-twin report definitions and a stale ESLint directive.
These are maintainability items, not acceptance blockers, and were not broadly
refactored in this cycle.

## F. Backend

Fresh Release-mode backend tests passed 118/118, including the new
`SecurityRegressionTests`, `DashboardReportsTests` and `DashboardEndpointTests`
suites. Locked .NET restore, project-scoped whitespace checks and
`dotnet ef migrations has-pending-model-changes` passed.

Fixed in commit `092b731a158249b88063fef33212cd38575701a8`:

- `/api/loans` list, detail and create now resolve a persisted user with
  `loans.view`/`loans.create` and use `user.InstitutionId`; caller-supplied
  institution IDs are ignored.
- Loan application create requires `loans.create`; reject requires
  `loans.approve`.
- `OtpVerificationService` uses an injected `TimeProvider`, so expiry is
  deterministic and matches issuance.
- `PasswordResetGrant.Version` is an EF concurrency token; completion catches
  `DbUpdateConcurrencyException` and does not report success on a stale write.
- OTP email copy states five minutes, matching `EmailChallenge.cs`.

`GET /api/dashboard/reports` resolves the persisted user, requires
`dashboard.members.view`, scopes by institution and granted branches, sets
`Cache-Control: no-store`, and returns integer strings. `DashboardReports`
exposes eight metrics and five charts computed from `Clients`, `Loans`,
`LoanAccounts` and `LoanApplications`. Unsupported panels are returned with
reasons instead of estimated values. The existing `/api/dashboard/members`
endpoint remains for compatibility. Branch-scope enforcement remains an open
system-wide P0 defect despite the report's own grant scoping.

Open backend design defects:

- Branch scope is never enforced. `BranchAccess` and `RoleGrantReader` are
  unit-tested, but no endpoint calls `IsAllowed`; a branch-scoped grant for one
  branch can read another branch's data. This is P0 and requires a designed fix
  across all endpoints plus a decision for resources with no `BranchId`.
- Session lock and reauthentication states are unreachable and their endpoints
  always return 400; the overlay is not mounted.
- Loan application approval has no state-transition whitelist, no requester
  identity, no self-approval guard and no audit event.
- Charges bind to the first loan product returned because no product ID is
  posted.
- Password reset emits no audit events and has no distinct administrator
  recovery control.
- OTP resend is anonymous and does not invalidate earlier codes.
- Loan application create omits `clientId`, `productId` and `loanOfficerId`, so
  `Guid.Empty` foreign keys can be persisted.

## G. Database

The final isolated rehearsal evidence is
`evidence/acceptance-2026-11-18/AUDIT_DASHBOARD_FINAL_MIGRATION_RECOVERY.json`,
with console output in
`evidence/acceptance-2026-11-18/logs/audit-dashboard-final-migration-rehearsal.log`:

| Measure | Result |
|---|---|
| Applied migrations | 27 |
| First / last | `20261114131310_InitialStaffIdentity` / `20261118094953_PasswordResetGrantConcurrency` |
| Application tables | 40 |
| Schema fingerprint | `64a5a8f8c1237a3fde01dad9c69aab87e0e65ebdfb0d36e8dd4d563e36672826` |
| Backup | Custom format, 92,808 bytes, `pg_dump` exit 0, SHA-256 `c09f55f83025607840944fbb1f9bdf081800cec32734b9da02bf6f2ad90f1cfd` |
| Restore | `pg_restore` exit 0, matching fingerprint, tables and migration count |
| Model check | No pending model changes |

The new concurrency migration is metadata-only and has empty `Up`/`Down` bodies.
No production, development or preserved test database was modified. The dev
database still has no `__EFMigrationsHistory`, so production provenance remains
unverified. A-03 remains open.

Dashboard report verification used only the disposable
`aimscams_manual_audit_20261118` database on the preserved local PostgreSQL
server. A real sign-in challenge was created and consumed there, the issued
cookie was used for the report request, and the response was compared with
independent SQL aggregates. Evidence:
`evidence/acceptance-2026-11-18/dashboard-comparison/REAL_DATABASE_REPORT_VERIFICATION.json`.
No credential, OTP, cookie, token, customer name or financial value from that
session was recorded in repository evidence.

## H. Security

Five explicit CSRF tests pass for token issuance, missing-token rejection,
valid-token success, cross-cookie rejection and safe GET behavior. Unsafe
cookie-authenticated `/api` requests require `RequestVerificationToken`;
anonymous endpoints remain excluded. Local cookie settings are HttpOnly, Secure
and SameSite=Strict, with production using `CookieSecurePolicy.Always`. The real
dashboard verification observed one issued authentication cookie with path `/`,
`Secure`, `SameSite=Strict` and `HttpOnly`; the report endpoint returned 200 only
when that session cookie was supplied. This is local evidence, not production
CSRF proof.

Other local results: no raw user-controlled SQL; no
`dangerouslySetInnerHTML`/`innerHTML`/`eval`/`new Function` usage; no inline
secret patterns; npm and NuGet advisory checks clean; development OTP bypass
requires both development mode and an explicit configuration flag.

Security acceptance remains NO-GO because of:

1. P0 branch-scope non-enforcement (section F).
2. Unverified production origin, reverse-proxy, cookie and TLS behavior for
   CSRF.
3. Unverified production secret store and certificate chain.
4. Missing audit events for reset, approval and several mutations.
5. Unreachable session lock/reauthentication controls.
6. Anonymous OTP resend with coexisting valid codes.

The full CSRF matrix requested for production — missing, invalid, valid, expired,
token/session mismatch, cross-origin, same-origin, login/logout, renewal, cookie
flags and reverse-proxy behavior — has not been executed against a production
configuration. Five local tests are not a substitute for that matrix.

## I. Financial integrity

Money is represented as integer minor units in domain entities and labeled as
`TSh minor units` in source-aligned UI headers. No fee, interest, tax,
rounding, reversal, maker-checker, ledger-posting or financial-year rule was
invented. Dashboard disbursement totals sum existing `PrincipalAmountMinor`
values and are displayed as raw integer minor units with an explicit unit note;
no currency conversion or derived financial rule was added.

No transaction entity, posting endpoint, approval endpoint, reversal endpoint,
journal, ledger-write service or idempotency key exists. Therefore posting
immutability, balanced entries, reversal correctness, duplicate prevention,
posting concurrency and rounding reconciliation cannot be verified. Loan
application approval is not a financial posting and also lacks the required
state/self-approval/audit guards. Financial integrity is **not accepted**.

## J. Visual review

| Measure | Result |
|---|---:|
| Screenshot evidence files | 106 |
| Readable images | 106 |
| Unreadable images | 0 |
| Manifest hash matches | 83/83 |
| Images visually inspected | 0 |
| Images accepted as matching the reference | 0 |

`scripts/verify-screenshot-evidence.py` verifies presence, readability and hash
stability. It explicitly records `visual_review_performed=False`; it does not
perform visual review. No vision-capable reviewer opened the images or the
primary reference `C:\Users\atili\Downloads\system_reference_UI.png`. DOM
geometry and computed colors are not visual acceptance. See
`VISUAL_ACCEPTANCE_REGISTER.md`.

## K. CI/CD and local gates

| Gate | Fresh result | Log or evidence |
|---|---|---|
| Locked npm restore | 78 packages, 0 vulnerabilities | `audit-dashboard-final-npm-ci.log` |
| Frontend lint | Pass, 89 files | `audit-dashboard-final-frontend-lint.log` |
| Frontend build and types | Pass, 2150 modules | `audit-dashboard-final-frontend-build.log` |
| Playwright | 120/120 | `audit-dashboard-final-playwright.log` |
| npm audit | 0 vulnerabilities | `audit-dashboard-final-npm-audit.log` |
| Secret scan | 321 tracked text files, 0 findings at the code gate; 323 after the two dashboard C# files became tracked, 0 findings after final documentation edits | `audit-dashboard-final-secret-scan.log`, `audit-dashboard-final-secret-scan-after-docs.log`, `audit-dashboard-final-secret-scan-after-final-docs.log` |
| NuGet advisories | Pass for all four projects | `audit-dashboard-final-nuget-advisories.log` |
| Backend locked restores | Pass for tests and both integration projects | `audit-dashboard-final-backend-restore-*.log` |
| Backend whitespace | Pass for API, tests and both integration projects | `audit-dashboard-final-whitespace-*.log` |
| Backend tests, Release | 118/118 | `audit-dashboard-final-backend-tests.log` |
| Reporting integration runtime | Pass on a disposable PostgreSQL cluster | `audit-final-reporting-integration.log` |
| Bootstrap integration runtime | Not run locally; Linux `pty` unavailable | Remote-CI gate only |
| EF model consistency | No pending changes | `AUDIT_DASHBOARD_FINAL_MIGRATION_RECOVERY.json` |
| Migration rehearsal | 27 migrations, 40 tables, restore match `True` | `AUDIT_DASHBOARD_FINAL_MIGRATION_RECOVERY.json` |
| Real dashboard database comparison | Report status 200, 8/8 metrics and 5/5 charts match direct SQL, 25 unsupported panels | `REAL_DATABASE_REPORT_VERIFICATION.json` |
| Screenshot integrity | 106 readable, 83/83 hashes, 0 visually reviewed | `audit-final-screenshot-integrity.json` |

`.github/workflows/ci.yml` runs frontend checks, backend checks, locked restores,
whitespace, Release tests, secret/advisory checks and two PostgreSQL integration
projects. The reporting integration passed locally against a disposable
PostgreSQL 17 cluster that used port 55442, synthetic records and retained
synthetic schemas; the cluster was stopped and removed after the run. The
bootstrap integration was not run locally because it launches a Linux
pseudo-terminal through `python3`, which this Windows environment cannot
provide. It remains a remote-CI gate. No remote CI run is claimed before explicit
push authorization. Branch protection is a separate owner task.

## L. External dependencies and owner decisions

External evidence requests are preserved in `EXTERNAL_EVIDENCE_REQUESTS.md`.
The owner must resolve:

- A-01: live reset trace, delivery/session proof and flow mapping.
- A-02: live posting evidence and signed financial rules.
- A-03: production migration/backup/rollback records and DBA sign-off.
- A-04: authoritative COA, rules, mappings, Q-004 and finance sign-off.
- A-05: SMTP host/credentials, safe delivery, TLS proof and SMS decision.
- A-06: fee/tax ledger mappings, `IMPORTED` terminology and Finance-approved
  configuration; the editable-import disposition is already recorded in `D-038`.
- Visual: named reviewer for the historical 106 images and the fresh 27-image
  pack in `VISUAL_REVIEW_PACK_2026-11-28.md`.
- Security: production CSRF origin/proxy/cookie proof, secret store and TLS chain.
- Branch scope: whether branch-scoped grants may read resources with no
  `BranchId`, and the enforcement design for branch-bearing resources.
- Session lock/reauth policy, approval state machine and self-approval rule,
  charge-product selection, reset/admin recovery audit controls, OTP resend
  invalidation and loan-application foreign-key requirements.

No missing rule or decision was assumed.

## M. Git state

| Field | Value |
|---|---|
| Branch | `feature/staff-access` |
| Audit baseline | `d55a38457ab1a40c1699e5db7aa73baef67c0f18` |
| Code remediation commit | `092b731a158249b88063fef33212cd38575701a8` |
| Dashboard implementation commit | `9f0c7bf291c7d8a33fa8452b1dd5d253656d7114` |
| Audit documentation commits | `1969ec6d31e620d8fbaf03ebadd09db3521fa228` plus final hash-reconciliation and dashboard documentation commits |
| Original seven commits | Preserved unchanged |
| Push / merge / deploy | None performed |
| History changes | No rewrite, reset, amend, squash or merge |
| Untracked directories | `.opencode/`, `.playwright-mcp/`, `docs/wakandi-spec/`, `evidence/` preserved |

The branch was ahead of `origin/feature/staff-access` by 30 commits at the audit
baseline, by 34 at the dashboard implementation commit, and by 35 after the
final documentation commit. It remains unpushed. No credentials, OTPs,
passwords, cookies, tokens or real customer data were committed.

## N. Evidence preservation

- Fresh gate logs are under `evidence/acceptance-2026-11-18/logs/` with
  `audit-final-*`, `audit-constraints-*` and `audit-dashboard-final-*` names.
  Earlier failed, interrupted and passing logs remain separate.
- Dashboard comparison, real-database verification and final migration evidence
  remain under the untracked `evidence/` directory, as required by the rule
  against committing private audit evidence.
- Screenshots and manifests remain in their original evidence directories. No
  screenshot was overwritten or replaced.
- `docs/local/` is gitignored; the private deep-audit working note is retained
  locally only.
- Temporary scripts and historical logs under
  `C:\Users\atili\AppData\Local\Temp\opencode\` are preserved.
- Isolated migration verification used temporary databases that the rehearsal
  script created and removed. The preserved dev, test and isolated server data
  were not altered.
- No real notification, financial transaction, production change or customer
  data was introduced.

## O. Exact management actions

GO cannot be reconsidered until every item below is closed and recorded by the
named owner:

1. **Wakandi system owner and business owner:** supply authorised reset endpoint
   captures, delivery/session proof and written approval of the email-OTP
   mapping.
2. **Finance and operations owners:** supply live transaction workflows and
   signed rules for posting, approval, reversal, fees, balances, ledger mapping,
   idempotency and audit.
3. **DBA or platform owner:** supply production migration history, backup and
   restore evidence, rollback plan, change window and written sign-off.
4. **Finance owner:** supply the authoritative COA, financial-year and category
   rules, tax/inter-branch mappings, Q-004 decision and sign-off.
5. **Platform and messaging owners:** confirm SMTP host/port, place credentials
   in the approved secret store, provide a safe delivery test and TLS evidence,
   and decide whether SMS is required.
6. **Product owner:** resolve the remaining A-06 import policy gaps for
   fee/tax ledger mappings, `IMPORTED` terminology and Finance-approved
   configuration. The editable-import disposition is recorded in `D-038`.
7. **Human or vision-capable reviewer:** open the historical 106 images and the
   fresh 27-image pack in `VISUAL_REVIEW_PACK_2026-11-28.md`, compare them with
   the reference and recorded live screens, and sign off or file defects in
   `VISUAL_ACCEPTANCE_REGISTER.md`.
8. **Security owner:** provide production CSRF origin/proxy/cookie evidence,
   secret-store confirmation and TLS chain evidence.
9. **Architecture and security owners:** approve the branch-scope enforcement
   design, session lock/reauth policy, loan-approval state machine and
   self-approval rule; then implement and test those defects.
10. **Product and API owners:** decide charge-product selection, reset/admin
    recovery audit controls, OTP resend invalidation and required loan-application
    foreign keys; then implement and test them.
11. **Repository owner:** configure required branch protection, review the CI
    workflow remotely, and only then give explicit written authorization for
    push, merge and deployment.
12. **Product and data owners:** approve the Dashboard metric definitions,
    filter behavior, UTC period semantics, arrears/PAR classifications, cash-flow
    categories, minor-unit presentation and the disposition of all 25
    unavailable panels before any of them is implemented or shown as complete.

Until all twelve actions are closed, the decision remains **NO-GO**. Do not push,
merge, deploy or publish on the strength of local gates alone.

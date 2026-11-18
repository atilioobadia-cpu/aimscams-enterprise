# Final acceptance report

Audit date: 2026-11-18. Branch: `feature/staff-access`. Baseline commit:
`b5c774e542796c011a29f201b66752be71f70d19`. Acceptance closure commit:
`56a017fffee8cb8199c4efa5333d070560f72dbf`. This report records the original
acceptance closure plus later tested CSRF, row-action menu, pagination and CI
security gates. It does not grant production acceptance.

## A. Executive Decision

**NO-GO.**

The seven original commits are preserved. Tested source-alignment corrections,
the A-06 label fix, the footer logo replacement, CSRF enforcement, system-wide
three-dot row action menus and page-size choices `10, 20, 50, 100, 500` are
implemented in later logical commits. Fresh automated gates pass: frontend lint,
build, 116/116 Playwright tests, npm audit, locked npm restore, backend locked
restore, 102/102 backend tests, both whitespace checks, NuGet advisory check and
secret-pattern scan. An isolated PostgreSQL zero-state migration, backup and
restore rehearsal passed.

Acceptance cannot be granted because A-01 through A-05 still require live source
evidence, approved financial rules, DBA sign-off, authoritative accounting data
or production messaging configuration. A-06 is coded honestly as read-only but
still needs an owner product decision. Zero of 106 captured images were visually
inspected by a vision-capable reviewer. No live financial transaction,
production change, real notification, push, merge or deployment was performed.

## B. Acceptance Register

| Id | Initial status | Final status | Implementation | Verification | Evidence | Remaining dependency |
|---|---|---|---|---|---|---|
| A-01 | Unverified | Open; local implementation and synthetic tests pass | Reset endpoints, expiry, lockout, single-use grants, password validation and session revocation | SOURCE VERIFIED partial; IMPLEMENTED yes; AUTOMATED TESTED yes; BROWSER VERIFIED synthetic only; VISUALLY REVIEWED no; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no | `A01_PASSWORD_RESET.md`, `tests/password-reset-flow.spec.ts`, `backend.tests/PasswordResetFlowTests.cs`, acceptance gate logs | Live endpoint capture, real delivery/session proof and owner flow decision |
| A-02 | Unverified; no write endpoint | Open; source-aligned read-only presentation only | Source-aligned teller, online and all-transaction grids; no posting/approval/ledger write service | SOURCE VERIFIED partial; IMPLEMENTED partial; AUTOMATED TESTED presentation only; BROWSER VERIFIED presentation only; VISUALLY REVIEWED no; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no | `A02_TRANSACTION_LIFECYCLE.md`, `tests/system-workspaces.spec.ts`, `evidence/acceptance-2026-11-18/teller-desktop.png`, `online-desktop.png` | Source rules and finance approval before any write implementation |
| A-03 | Production provenance and recovery unverified | Isolated rehearsal passes; production open | 26 EF migrations; no pending model changes | SOURCE VERIFIED no; IMPLEMENTED yes; AUTOMATED TESTED yes; BROWSER VERIFIED N/A; VISUALLY REVIEWED N/A; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no | `A03_DATABASE_MIGRATION_READINESS.md`, `backend.tests/MigrationCoverageTests.cs`, `evidence/acceptance-2026-11-18/logs/migration-recovery-verification.json` | DBA sign-off, production apply/rollback records and approved recovery plan |
| A-04 | Owner sign-off missing | Open; source-aligned structure only | Source-aligned COA and entries headers, synthetic 11-row paginated COA, read accounting configuration endpoints | SOURCE VERIFIED partial; IMPLEMENTED partial; AUTOMATED TESTED presentation only; BROWSER VERIFIED presentation only; VISUALLY REVIEWED no; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no | `A04_ACCOUNTING_APPROVAL.md`, `evidence/acceptance-2026-11-18/coa-desktop.png`, `entries-desktop.png` | Authoritative COA, rules, mappings, Q-004 decision and finance sign-off |
| A-05 | SMTP/SMS configuration unverified | Email implemented; production and SMS blocked | `IEmailSender`/`SmtpEmailSender` with fail-closed config and StartTLS; no invented SMS provider | SOURCE VERIFIED partial; IMPLEMENTED email only; AUTOMATED TESTED with fake sender; BROWSER VERIFIED no delivery; VISUALLY REVIEWED no; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no | `A05_NOTIFICATION_READINESS.md`, `backend.tests/EmailSenderRegistrationTests.cs`, `backend.tests/SmtpEmailSenderTests.cs`, gate logs | Approved host/credentials, delivery test and SMS provider/sender decision |
| A-06 | Open; source decision and new commit required | Code fix implemented and tested; owner disposition open | `transactionImport` uses `readOnlySource`, no create label, remains read-only | SOURCE VERIFIED partial; IMPLEMENTED yes; AUTOMATED TESTED yes; BROWSER VERIFIED yes; VISUALLY REVIEWED no; BUSINESS APPROVED no; PRODUCTION CONFIGURATION VERIFIED no | `A06_TRANSACTION_IMPORT.md`, `tests/helpers/expectations.ts`, `tests/system-workspaces.spec.ts`, `evidence/acceptance-2026-11-18/import-desktop.jpeg` | Owner decision on Q-005 |

Full detail is in `ACCEPTANCE_REGISTER.md`.

## C. Functional Results

### Pages and workflows

- All 37 registered top-level routes and 4 audited product-form child routes are
  reachable with expected headings and active navigation.
- Password sign-in, email OTP, reset UI state machine, user/role management,
  products, rates, policies, loans, savings, dashboard and clients have
  automated coverage.
- Accounting and transaction workspaces now render the headers observed on the
  live Wakandi pages. Amount columns explicitly say `TSh minor units`.
- Transaction import is explicitly synthetic read-only; no upload pipeline is
  implied.
- Multi-action data rows use a shared accessible three-dot menu. A read-only
  audit found no remaining direct multi-action row buttons or stale Playwright
  locators.
- Applicable lists expose page sizes `10, 20, 50, 100, 500`, default to 10 and
  show accurate range/count text.
- No transaction posting, approval, reversal or ledger-write workflow was
  implemented because no approved source rules exist.

### APIs

- Application endpoints use the MFA-assured default/fallback policy.
- Reset `/start`, `/verify` and `/complete` are intentionally anonymous and map
  throttling, delivery failure, lockout and validation failures to explicit
  status codes.
- Read-only accounting configuration endpoints exist. No financial write
  endpoint exists.
- `GET /api/antiforgery/token` issues an ASP.NET Core request token with
  `no-store`. Unsafe `/api` requests with a cookie-authenticated identity must
  send `RequestVerificationToken`; explicitly anonymous endpoints remain
  excluded. Five backend tests cover issuance, rejection, success, cross-cookie
  rejection and safe GET behavior.
- Authorization is enforced server-side through persisted role grants and
  institution/branch scope; UI hiding is not treated as a security control.

### Database

- 26 EF migrations, 40 application tables and no pending model changes.
- Isolated fresh migrate, backup and restore rehearsal passed with matching
  schema fingerprints.
- The dev database has no `__EFMigrationsHistory`; production provenance was
  not established.

### Integrations

- SMTP sender abstraction and fail-closed `SmtpEmailSender` exist.
- Fake/capture senders are used in tests. No real delivery was performed.
- No SMS provider, sender ID or credentials exist.

## D. Test Results

All logs are preserved in `evidence/acceptance-2026-11-18/logs/`.

| Area | Exact result |
|---|---|
| Frontend lint | `npm run lint`: pass, 89 files, no warnings or errors (`lint-final-ui.log`) |
| Frontend build and types | `npm run build`: pass, 2150 modules transformed (`build-row-actions.log`) |
| Browser and accessibility | `npm test`: 116/116 pass on desktop and 320px Chromium (`playwright-final-116.log`) |
| npm audit | `npm audit --audit-level=high`: 0 vulnerabilities (`npm-audit-row-actions.log`) |
| Locked npm restore | `npm ci --ignore-scripts`: 78 packages, 0 vulnerabilities (`npm-ci-row-actions.log`) |
| Backend locked restore | Pass with `C:\Users\atili\.dotnet\dotnet.exe` (`dotnet-restore-row-actions.log`) |
| Backend tests | 102/102 pass, 0 failed, including five CSRF tests (`backend-tests-row-actions.log`, `csrf-backend-tests.log`) |
| Backend whitespace | API and test projects both pass, exit 0 (`dotnet-format-api-row-actions.log`, `dotnet-format-tests-row-actions.log`) |
| NuGet advisories | All four projects pass, no vulnerable packages (`nuget-advisories-row-actions.log`) |
| Secret scan | 315 tracked working-tree text files, 0 findings before the documentation commit (`secret-scan-final-staged.log`); 316 tracked files, 0 findings after it (`secret-scan-final-committed.log`) |
| Database rehearsal | 26 migrations, 40 tables, schema fingerprint `494508ca72cf906c91bc0d9fdeb023de6ec7d4e242e04f95c967f639f946e2c8`, restore match `True` (`migration-recovery-verification.json`) |

The default PATH resolves to a .NET host without an SDK; the original failure is
preserved in `acceptance-backend-restore-sdk-path-failure.log`. The successful
NuGet run set `DOTNET` to `C:\Users\atili\.dotnet\dotnet.exe`. `global.json` was
not changed. The final browser log contains Vite proxy `ECONNREFUSED` lines for
`/api/antiforgery/token` in tests that mock authenticated APIs but not that
endpoint; `csrfHeaders()` intentionally returns no header when the endpoint is
unavailable, and all 116 tests still passed. No test was skipped, disabled,
weakened or silenced. Earlier failed and interrupted logs were preserved
separately.

### Browser verification

- Existing Chrome session `pageId 6` was used; no new window, tab or browser
  context was opened.
- `evidence/visual-audit-2026-11-18T05-43-31-539Z/visual-audit-results.json`:
  41 routes at 1440px and 320px, 82 route results, 82/82 expected `h1` values,
  82/82 active navigation items, 0 denied routes, 0 "unavailable" routes, 0
  document-level overflow and 0 console/page/request/HTTP >= 400 issues.
- 31 mobile results had table actions outside the initial viewport; each was
  verified reachable inside `overflow-x: auto`, not clipped.
- New source-alignment captures: 5 successful images and 10 preserved failed or
  timeout images in `evidence/acceptance-2026-11-18/`. Changed screens rendered
  expected headings and labels with 0 console errors and no document-level
  overflow.
- New row-action and pagination captures: 6 images in
  `evidence/acceptance-2026-11-18/ui-controls/`. Menus opened with three items,
  supported keyboard and pointer interaction, stayed inside desktop and mobile
  viewports, and page-size `500` was selected with 12 synthetic rows visible.
  No console or page errors occurred; one locally fulfilled `net::ERR_ABORTED`
  request was recorded per viewport.

### Security verification

Authentication, session, password, MFA, role, branch, API authorization,
privilege-escalation, validation, injection, XSS, CSRF tokens, rate limiting,
sensitive exposure, audit-log and dependency checks are recorded in
`SECURITY_ACCEPTANCE_REPORT.md`. Notable results: cookie auth is HttpOnly,
Secure and SameSite=Strict; five antiforgery-token tests pass locally; no raw
user-controlled SQL was found; no `dangerouslySetInnerHTML`/`innerHTML`/`eval`
usage was found; npm and NuGet advisory checks are clean. Production origin,
cookie and TLS behavior remain unverified.

## E. Visual Review

| Measure | Result |
|---|---:|
| Screenshots captured and technically checked | 106 |
| Screenshots visually inspected | 0 |
| Screenshots accepted as visually matching the reference | 0 |

The 106 images comprise 83 historical visual-audit PNGs, 15 images in the
acceptance directory (5 successful and 10 preserved failures), 2 footer
captures and 6 new row-action/pagination captures. The primary reference
`C:\Users\atili\Downloads\system_reference_UI.png` exists but could not be opened
by this model.

Objective findings: all 82 route headings and active navigation items matched;
no document-level horizontal overflow; 31 mobile routes required horizontal
scrolling inside table containers; the policies dialog stayed inside the
viewport; no failed requests or console/page errors were observed in the earlier
route audit. Screenshot files were checked for existence, dimensions and
non-flat content.

For the new controls, the open menu measured 184 x 100 px and stayed inside both
1440 x 900 and 320 x 720 viewports; it contained three items and used computed
background `rgb(51, 51, 51)` and item text `rgb(245, 245, 245)`. Selecting
`500` updated the control and left 12 synthetic rows visible. No console or page
errors occurred. One `net::ERR_ABORTED` was recorded per viewport for a locally
fulfilled screenshot-route request; the data still rendered. These are DOM and
layout measurements, not visual judgments.

Corrections were made from live source observations and DOM checks, not from
visual inspection. No visual acceptance is claimed. Details are in
`VISUAL_ACCEPTANCE_REGISTER.md`.

## F. Financial Integrity

- Money is stored and transported as integer minor units; UI labels now say
  `TSh minor units` explicitly.
- No transaction entity, posting endpoint, approval endpoint, ledger-write
  path, journal, posting service or idempotency key exists.
- The chart of accounts is synthetic and read-only in the UI; no authoritative
  live COA was imported.
- No fee, interest, balance, tax, inter-branch, reversal, maker-checker or
  double-entry rule was invented.
- No real financial transaction, production data mutation or data cutover was
  performed.
- The isolated migration/backup/restore rehearsal proves schema consistency,
  not financial correctness or production provenance.

Financial integrity is therefore **not accepted**. Source rules and finance
approval are prerequisites for any posting implementation.

## G. Outstanding Risks

| Risk | Status | Impact |
|---|---|---|
| A-01 live reset evidence and flow mapping | Open | Cannot accept reset against Wakandi or production |
| A-02 transaction lifecycle rules | Open | No posting, approval or ledger behavior can be implemented safely |
| A-03 production migration provenance and DBA sign-off | Open | No production migration or recovery acceptance |
| A-04 authoritative COA/rules and finance sign-off | Open | Accounting output cannot be certified |
| A-05 SMTP host/credentials and SMS provider | Open | No real delivery or production configuration proof |
| A-06 owner disposition on editable vs read-only import | Open | Product behavior remains undecided |
| Human visual review of 106 images | Open | Branding, alignment and visual fidelity are unverified |
| Production CSRF origin/cookie configuration | Open | Local token tests pass but production behavior is unproven |
| Development OTP bypass configuration | Open in production verification | Must remain disabled outside development |
| Audit-event coverage for every mutation | Open | Full auditability is not established |
| Production secret store and TLS chain | Open | No production security configuration proof |
| Continuous NuGet advisory monitoring | Open | CI check is point-in-time only |
| Push authorization | Open | All local gates pass, but no push, merge, deployment or publication is authorized |

## H. Git Status

| Field | Value |
|---|---|
| Branch | `feature/staff-access` |
| Current HEAD | Final documentation commit following `983e8c6bb0395eeb06d8fe731906b24e70827577`; resolve exactly with `git rev-parse HEAD` |
| Baseline HEAD | `b5c774e542796c011a29f201b66752be71f70d19` |
| Acceptance closure commit | `56a017fffee8cb8199c4efa5333d070560f72dbf` |
| Earlier report commits | `31a36c1f68531bff962209c6a4d6c2825a9357cf`, `71f2872140b739a4390f508f74ef7d986e53c941` |
| Footer logo commit | `aa25779475a6734fe0a786b8a073afc886394a0f` |
| Latest source/tests/CI commit | `983e8c6bb0395eeb06d8fe731906b24e70827577` |
| Original seven commits | Preserved unchanged, from `589a181` through `b5c774e` |
| Remote tracking | Ahead of `origin/feature/staff-access` by 28 commits at the latest source commit; no push performed |
| Push/merge/deploy | None performed |
| History changes | No rewrite, reset, amend, squash, merge or tag |
| Committed work | Source-aligned grids, A-06 correction, footer logo, CSRF enforcement, shared row actions, pagination choices, CI security gates, regression tests and acceptance documentation |
| Uncommitted tracked changes | None after the final documentation commit |
| Preserved untracked | `.opencode/`, `.playwright-mcp/`, `docs/wakandi-spec/` and `evidence/` |

The footer logo change passed the full frontend gate and desktop/mobile browser
checks and was committed separately. No credentials, OTPs, passwords, cookies,
tokens or real customer data were committed.

## I. Cleanup

| Resource | State |
|---|---|
| Enterprise preview on port 4177 | Stopped; port confirmed not listening |
| Mock API on port 5042 | Stopped; port confirmed not listening |
| Isolated PostgreSQL server on port 55440 | Still listening; no schema, data, role or configuration changed during the audit |
| Migration/backup/restore rehearsal databases | Created only for isolated verification; not used for production or dev/test data |
| Temporary scripts and logs | Preserved under `C:\Users\atili\AppData\Local\Temp\opencode\`; selected evidence copied to `evidence/acceptance-2026-11-18/logs/` |
| Failed/interrupted evidence | Preserved separately; never overwritten |
| Real notifications, financial transactions and production changes | None performed |

## J. Recommended Next Action

The user, or the designated owner, must supply the following before GO can be
reconsidered:

1. Authorised live Wakandi reset endpoint captures, real delivery/session proof
   and approval of the phone/email versus Enterprise email-OTP mapping.
2. Live transaction posting/approval/reversal evidence and signed financial
   rules, including maker-checker, thresholds, ledger mapping and idempotency.
3. Production migration/backup records, rollback plan and DBA sign-off.
4. Authoritative COA export, financial-year/category/tax/inter-branch rules and
   written finance sign-off.
5. Confirmed production SMTP host and credentials through a secret store, a
   safe delivery test, and an SMS provider/sender decision if SMS is required.
6. Owner decision on Q-005: whether transaction import should remain explicitly
   synthetic-read-only or become editable with a real pipeline.
7. Human or vision-capable review of all 106 captured images, recorded in
   `VISUAL_ACCEPTANCE_REGISTER.md`.
8. Confirm production CSRF origin, proxy and cookie behavior, the secret store
   and the TLS chain.
9. After those closures, give explicit authorization before any push, merge or
   deployment; do not treat the local gates as production approval.

Until then, **do not push, merge, deploy or publish**.

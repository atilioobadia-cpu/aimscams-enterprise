# Acceptance test results

Every acceptance run records the command, the result, and where the evidence is stored.
No page is marked verified without an entry here.

## Baseline, 2026-11-17

Environment: `feature/staff-access` at `0029694`, backend on `5042`, frontend on `5173`,
database `aimscams_enterprise_dev` on `55440`.

| Check | Command | Result |
|---|---|---|
| Frontend build | `npm run build` | Pass, built in 1.08 s |
| Frontend tests | `npm test` | Pass, 36 tests |
| Backend tests | `dotnet test backend.tests/... -c Release` | Pass, 65 tests |
| Backend readiness | `GET /health/ready` | HTTP 200 |
| Frontend lint | `npm run lint` | Pass with two pre-existing findings in `useSessionState.ts` to resolve in Phase 0 |

## Acceptance record template

```
## Page - <name>

Date:
Route:
Commit:

| Gate | Evidence | Result |
|---|---|---|
| Live inspection | PAGE_INSPECTION_EVIDENCE.md E-NNN | |
| Source audit | files read | |
| Enterprise audit | files read | |
| Frontend | Playwright test name | |
| Backend | xUnit test names | |
| Database | psql verification | |
| Permissions | 403 test | |
| Audit event | psql verification | |
| UI states | Playwright assertions | |
| Build | command | |
| Lint | command | |
| Source comparison | notes | |
| Tracker updated | yes/no | |
```

## Phase 0 acceptance

Run on 2026-11-17 on `feature/staff-access`, working tree including the routing
foundation.

| Gate | Evidence | Result |
|---|---|---|
| Frontend build | `npm run build` | Pass, 2106 modules, 273.24 kB bundle |
| Frontend lint | `npm run lint` | Pass, 0 findings in 40 files |
| Frontend tests | `npm test` | Pass, 50 tests, 4 workers |
| Backend tests | `dotnet test ... --configuration Release --no-restore` | Pass, 66 tests |
| Backend whitespace | `dotnet format whitespace --verify-no-changes` (api and tests) | Pass, no output |
| Dependency audit | `npm audit --audit-level=high` | Pass, 0 vulnerabilities |
| Anonymous deep link | `tests/route-guard.spec.ts` "an anonymous deep link lands on the sign-in page" | Pass, redirect to `/access`, 0 client requests |
| Root route | `tests/route-guard.spec.ts` root shows sign in / authenticated opens dashboard | Pass |
| Signed-in `/access` | `tests/route-guard.spec.ts` redirect to dashboard | Pass |
| Missing permission | `tests/route-guard.spec.ts` "a ready page without its permission shows access denied and hides the nav entry" | Pass |
| Planned route | `tests/route-guard.spec.ts` "a planned route is not served as a placeholder page" | Pass |
| Session retry | `tests/route-guard.spec.ts` "an unverified session can be retried without a full page reload" | Pass |
| History and shell | `tests/shell-layout.spec.ts` navigation keeps the shell mounted and supports browser history | Pass |
| Accessibility | `tests/accessibility.spec.ts` | Pass, no serious or critical violations |

Navigation between implemented routes makes no document navigation request:
`tests/shell-layout.spec.ts` asserts the shell stays mounted and browser history
restores routes.

## Current gate run, 2026-11-17

Final gates on `feature/staff-access`, working tree including all uncommitted
Enterprise work. Frontend preview on `127.0.0.1:5173`, API on `127.0.0.1:5042`,
isolated dev database `aimscams_enterprise_dev` on `127.0.0.1:55440`.

| Check | Command | Result |
|---|---|---|
| Frontend lint | `npm run lint` | Pass, 85 files, no findings |
| Frontend build and types | `npm run build` | Pass, 2147 modules, 458.32 kB bundle |
| Browser and accessibility | `npm test` | Pass, 108 tests on desktop and 320px Chromium |
| npm dependency audit | `npm audit --audit-level=high` | Pass, 0 vulnerabilities |
| Backend whitespace (API) | `dotnet format whitespace backend/Aimscams.Enterprise.Api.csproj --verify-no-changes --no-restore` | Pass, no output |
| Backend whitespace (tests) | `dotnet format whitespace backend.tests/Aimscams.Enterprise.Api.Tests.csproj --verify-no-changes --no-restore` | Pass, no output |
| Backend tests and compilation | `dotnet test backend.tests/Aimscams.Enterprise.Api.Tests.csproj --configuration Release --no-restore` | Pass, 97 tests |
| npm lockfile | `npm ci --ignore-scripts` | Pass, 0 vulnerabilities |
| .NET lockfile | `dotnet restore backend.tests/Aimscams.Enterprise.Api.Tests.csproj --locked-mode` | Pass |

### Real-browser route verification

Local helper: `C:\Users\atili\AppData\Local\Temp\opencode\verify-routes.cjs` (not committed).
Evidence: `evidence/enterprise-verification/2026-11-17T19-26-06-633Z-route-results.json`.
Desktop and 320px screenshots with the same timestamp are in that directory.

| Measure | Result |
|---|---|
| Routes visited | 41 (37 top-level plus 4 product-form child routes) |
| Denied routes | 0 |
| Routes containing "unavailable" wording | 0 |
| Console, page error, failed request and HTTP >= 400 issues | 0 |
| Synthetic loan product create | HTTP 201 |
| Synthetic savings product create | HTTP 201 |

Every visited route rendered its expected `h1`. This verifies reachability,
navigation, permission gating and honest data labels; it does not accept
financial, ledger, transaction or reporting behavior against live Wakandi.

### Status semantics

`ready` in `src/routing/routes.ts` means a page passed its acceptance gate.
`interactive` means the page is reachable and usable with clearly labeled
synthetic development data but has not passed that gate. All 37 top-level
routes and the 9 registered child routes are reachable in the UI. Financial,
ledger, transaction, report and transaction-import workspaces are read-only and
labeled synthetic; configuration workspaces use localStorage-backed synthetic
records. The three transaction routes are `interactive`, not `ready`, because
live posting, approval and ledger behavior remain uninspected.

Screenshots were captured but not visually reviewed;
the browser evidence above is DOM- and network-level, supplemented by the
desktop and 320px Playwright projects.

## Final acceptance audit, 2026-11-18

Commit: `b5c774e542796c011a29f201b66752be71f70d19`. Branch:
`feature/staff-access`. Seven preserved commits were verified; tracked source
files had no diff against `HEAD` before the audit documentation was added.

### Fresh visual evidence run

Local helper: `C:\Users\atili\AppData\Local\Temp\opencode\visual-audit.cjs`
(not committed). Evidence:
`evidence/visual-audit-2026-11-18T05-43-31-539Z/visual-audit-results.json`.

| Measure | Result |
|---|---|
| Routes visited | 41 (37 top-level plus 4 product-form child routes) |
| Viewports | 1440px desktop and 320px mobile |
| Route screenshots | 82 (one per route and viewport) |
| Additional interaction screenshot | 1 policies dialog |
| Expected `h1` matches | 82 of 82 |
| Active navigation present | 82 of 82 |
| Denied routes | 0 |
| Routes containing "unavailable" wording | 0 |
| Document-level horizontal overflow | 0 |
| Console, page error, failed request and HTTP >= 400 issues | 0 |
| Dialog within viewport | Yes, rect 440,284 to 1000,616 |
| Mobile table actions outside initial viewport | 31 routes; reachable by `overflow-x: auto`, not clipped |
| Screenshot files missing from result references | 0 |
| Screenshot dimensions | 42 at 1440x900, 41 at 320x720 |
| Flat/single-color screenshots | 0 |

The PNG files were checked for existence, dimensions and non-flat sampled
content. No vision-capable reviewer opened them, so the screenshots are
**captured but not visually reviewed**. They
must not be counted as human-style visual acceptance. The route-by-route record
is in `FINAL_ACCEPTANCE_REPORT.md`.

### Database and migration checks

| Check | Evidence | Result |
|---|---|---|
| Migration discovery | `dotnet ef migrations list` with working SDK on PATH | Original discovery: 26 migrations, `20261114131310_InitialStaffIdentity` through `20261117190000_AddMissingLoanAccountTables`. Fresh audit rehearsal: 27 through `20261118094953_PasswordResetGrantConcurrency`. |
| Pending model changes | `dotnet ef migrations has-pending-model-changes` | "No changes have been made to the model since the last migration." |
| Generated migration script | `backend.tests/MigrationCoverageTests.cs:12-37` | Pass; required tables and ordering present |
| Dev database identity | Read-only psql | `aimscams_enterprise_dev`, port 55440, expected data directory |
| Dev database schema | Read-only psql | 40 application tables; app role has SELECT/INSERT/UPDATE/DELETE on all 40 |
| Test database schema | Read-only psql | 0 tables; no app-role grants |
| EF migration history | Read-only psql | Absent in both dev and test databases |
| Database mutation during audit | None | No schema, data, role or configuration was changed |

Migration provenance is therefore **not verified**. The dev schema cannot be
proven to have come from the original 26 migrations without a history table, and
the preserved test database does not exercise a real PostgreSQL chain. The fresh
audit rehearsal applies all 27 migrations in isolated temporary databases but
does not establish production provenance. See acceptance item A-03.

### Final gate runs, 2026-11-18

All logs are in `C:\Users\atili\AppData\Local\Temp\opencode\`. Failed and
interrupted runs are preserved separately and were not overwritten by a later
passing run.

| Run | Log | Result |
|---|---|---|
| Verified frontend gate (audit final) | `audit-final-lint.log`, `audit-final-playwright.log`, `audit-final-build.log`, `audit-final-npm-audit.log`, `audit-constraints-npm-ci.log` | Lint pass, 89 files; Playwright 116/116; build 2150 modules; npm audit 0; `npm ci --ignore-scripts` 78 packages, 0 vulnerabilities. |
| Verified backend gate (audit final) | `audit-constraints-backend-tests-release.log`, `audit-constraints-whitespace-api.log`, `audit-constraints-whitespace-tests.log`, `audit-constraints-dotnet-restore-locked.log`, `audit-final-advisories.log` | Release `dotnet test backend.tests/Aimscams.Enterprise.Api.Tests.csproj --configuration Release --no-restore`: 114 passed, 0 failed. Whitespace checks pass. Locked restore pass. NuGet advisories pass. |
| Integration projects (local checks) | `audit-constraints-whitespace-bootstrap-integration.log`, `audit-constraints-whitespace-reporting-integration.log`, `audit-constraints-restore-bootstrap-integration.log`, `audit-constraints-restore-reporting-integration.log` | Whitespace and locked restores pass. |
| Reporting integration runtime | `audit-final-reporting-integration.log`, `audit-final-reporting-integration-initdb.log`, `audit-final-reporting-integration-server.log` | Passed against a disposable PostgreSQL 17 cluster on port 55442 with retained synthetic schemas isolated from the preserved server. The cluster was stopped and removed after the run. |
| Bootstrap integration runtime | Not run locally | The project launches a Linux `pty` through `python3`, which this Windows environment cannot provide. It remains a remote-CI gate. |
| Migration rehearsal | `audit-final-migration-rehearsal.log`, `audit-final-migration-recovery-verification.json` | Isolated migrate/backup/restore pass: 27 migrations applied, 40 tables, fingerprint match `True`, counts match `True`. |
| Secret scan after documentation reconciliation | `audit-final-secret-scan-after-docs.log` | 321 tracked text files, 0 inline secret findings. |

The verified frontend run used the API on `127.0.0.1:5042` and no project file
was changed while it ran. No test was skipped, disabled, reduced or silenced.
The earlier failures were fixed by giving the footer image `alt="MFSL logo"` and
scoping the dashboard assertion to `.shell-header` with `exact: true`, then
rerunning the full gate.

### Sidebar footer browser verification

Helper: `C:\Users\atili\AppData\Local\Temp\opencode\footer-browser-check.cjs`.
Evidence: `footer-browser-check.json`, `footer-check-desktop.png` and
`footer-check-mobile.png` in the same temp directory.

| Viewport | Footer image | Overflow | Console/page errors | Failed requests | Navigation |
|---|---|---|---|---|---|
| 1440 x 900 | `alt="MFSL logo"`, 36 x 36 px, natural width 500, bottom 892 of 900 | `scrollWidth` 1440, no horizontal overflow | 0 | 0 | Accounts `aria-expanded=true`; `/clients` reached; `Clients` h1 visible |
| 320 x 720 | `alt="MFSL logo"`, 28 x 28 px, natural width 500, bottom 716 of 720 | `scrollWidth` 320, no horizontal overflow | 0 | 0 | Accounts `aria-expanded=true`; `/clients` reached; `Clients` h1 visible |

Routed API responses produced `net::ERR_ABORTED` on the original request in an
earlier draft; those are locally fulfilled responses, not server failures, and
are excluded from the final evidence. The PNGs were captured but not visually
reviewed by the model. The reused asset SHA256 is
`c69d3fb69b63f626767dcfd9273e495e9652512eaa5c919f9d62d5888fb4d50c`, matching
the user-supplied `mfsl_logo_systm.png`.

## Final acceptance closure run, 2026-11-18

This run closed the A-06 label defect and aligned the accounting and transaction
grid headers with the captured live Wakandi structures. The seven original
commits were preserved; the tested fixes are new logical acceptance work. At
this point the user-requested footer logo replacement remained uncommitted; it
was later committed separately as `aa25779475a6734fe0a786b8a073afc886394a0f`.

Gate logs were copied unchanged from the temporary run directory into
`evidence/acceptance-2026-11-18/logs/`. Failed and interrupted logs remain
separate files.

| Gate | Command / evidence | Result |
|---|---|---|
| Frontend lint | `npm run lint` | Pass, 85 files, no findings. `acceptance-lint.log` |
| Frontend build and types | `npm run build` | Pass, 2147 modules. `acceptance-build.log` |
| Browser and accessibility | `npm test` | Pass, 110/110 tests on desktop and 320px Chromium. `acceptance-tests.log` |
| npm dependency audit | `npm audit --audit-level=high` | 0 vulnerabilities. `acceptance-audit.log` |
| Locked npm restore | `npm ci --ignore-scripts` | 78 packages, 0 vulnerabilities. `acceptance-locked-restore.log` |
| Backend locked restore | `dotnet restore ... --locked-mode` with `C:\Users\atili\.dotnet\dotnet.exe` | Pass. `acceptance-backend-restore.log` |
| Backend tests | `dotnet test ... --configuration Release --no-restore` | 97/97 pass. `acceptance-backend-tests.log` |
| Backend whitespace, API | `dotnet format whitespace backend/Aimscams.Enterprise.Api.csproj --verify-no-changes --no-restore` | Pass, exit 0. `acceptance-backend-whitespace-api.log` |
| Backend whitespace, tests | Equivalent tests-project command | Pass, exit 0. `acceptance-backend-whitespace-tests.log` |
| NuGet advisories | `dotnet list package --vulnerable --include-transitive` | No vulnerable packages. `acceptance-nuget-vulnerabilities.log` |
| Secret-pattern scan | Tracked text files, values not printed | 312 files scanned, 0 inline secret findings. `acceptance-secret-scan.log` |
| Isolated migration, backup and restore | `migration-recovery-verification.json` | PASS: 26 migrations, 40 tables, matching fingerprints, restore match `True` |

The figures in this original closure table are preserved as historical evidence.
They were superseded by the fresh audit runs above: 116/116 frontend tests,
114/114 backend tests and 27 isolated migrations. No historical log was changed.

The default PATH resolves to `C:\Program Files\dotnet\dotnet.exe` without an SDK;
that failure is preserved in
`acceptance-backend-restore-sdk-path-failure.log`. No check was disabled,
weakened or skipped. `global.json` was not changed.

### Browser verification of the source-alignment changes

Existing Chrome session `pageId 6` was used; no new window, tab or browser
context was opened. The enterprise preview was served from
`http://127.0.0.1:4177` and the mock API from `127.0.0.1:5042`; both temporary
servers were stopped afterward.

Successful captures are `coa-desktop.png`, `entries-desktop.png`,
`teller-desktop.png`, `online-desktop.png` and `import-desktop.jpeg` in
`evidence/acceptance-2026-11-18/`. Earlier failed and timeout captures are
preserved in the same directory with `-server-unavailable` and
`-preview-timeout` suffixes.

| Screen | Result |
|---|---|
| Chart of accounts | Expected heading and source-aligned headers visible; 0 console errors; no document-level horizontal overflow |
| Entries | Expected heading and source-aligned headers visible; 0 console errors; no document-level horizontal overflow |
| Teller transactions | Expected heading and source-aligned headers visible; 0 console errors; no document-level horizontal overflow |
| Online transactions | Expected heading and source-aligned headers visible; 0 console errors; no document-level horizontal overflow |
| Transaction import | Expected heading and read-only source label visible; 0 console errors; no document-level horizontal overflow |
| All transactions | Exact headers asserted by `tests/system-workspaces.spec.ts`; no new successful screenshot |

These captures were technically checked but not visually reviewed. See
`VISUAL_ACCEPTANCE_REGISTER.md`.

## Final interaction and security closure run, 2026-11-18

This run added explicit CSRF-token coverage, a shared three-dot row action menu,
page-size choices `10, 20, 50, 100, 500`, and secret-pattern and NuGet advisory
CI gates. The NO-GO decision and all A-01 through A-06 dependencies were kept
unchanged.

| Gate | Command / evidence | Result |
|---|---|---|
| Frontend lint | `npm run lint` | Pass, 89 files, no findings. `lint-final-ui.log`, `lint-row-actions.log` |
| Frontend build and types | `npm run build` | Pass, 2150 modules, 465.16 kB JS / 42.77 kB CSS. `build-row-actions.log` |
| Browser and accessibility | `npm test` | Pass, 116/116 tests on desktop and 320px Chromium. `playwright-final-116.log` |
| Focused row actions | `npx playwright test tests/row-actions-and-pagination.spec.ts` | Pass, 6/6, including an axe check on an open menu. `row-actions-targeted-final.log` |
| npm audit | `npm audit --audit-level=high` | 0 vulnerabilities. `npm-audit-row-actions.log` |
| Locked npm restore | `npm ci --ignore-scripts` | 78 packages, 0 vulnerabilities. `npm-ci-row-actions.log` |
| Backend locked restore | `dotnet restore ... --locked-mode` with `C:\Users\atili\.dotnet\dotnet.exe` | Pass. `dotnet-restore-row-actions.log` |
| Backend tests | `dotnet test ... --configuration Release --no-restore` | 102/102 pass, including five CSRF tests. `backend-tests-row-actions.log`, `csrf-backend-tests.log` |
| Backend whitespace, API | `dotnet format whitespace ... --verify-no-changes --no-restore` | Pass, exit 0. `dotnet-format-api-row-actions.log` |
| Backend whitespace, tests | Equivalent tests-project command | Pass, exit 0. `dotnet-format-tests-row-actions.log` |
| NuGet advisories | `npm run check:advisories` with `DOTNET` set to `C:\Users\atili\.dotnet\dotnet.exe` | All four projects pass, no vulnerable packages. `nuget-advisories-row-actions.log` |
| Secret-pattern scan | `npm run scan:secrets` against staged working-tree content | 315 tracked text files, 0 findings. `secret-scan-final-staged.log` |
| Secret-pattern scan after documentation commit | `npm run scan:secrets` against final tracked working-tree content | 316 tracked text files, 0 findings. `secret-scan-final-committed.log` |
| UI interaction capture | `node scripts/capture-ui-evidence.mjs` | Menus opened and stayed inside both viewports; page-size `500` selected. `ui-controls-capture.log` and `ui-controls/ui-controls-check.json` |

The 102/102 backend figure in this historical interaction run was superseded by
the fresh audit Release run of 114/114, which added the security-regression
suite. The NO-GO decision was unchanged in both runs.

The full browser log includes Vite proxy `ECONNREFUSED` lines for
`/api/antiforgery/token` in tests that mock authenticated APIs but not that
endpoint. `csrfHeaders()` intentionally returns an empty header set when the
token endpoint is unavailable, preserving synthetic tests; all tests still
passed. No test was skipped, disabled, weakened or silenced.

`scripts/capture-ui-evidence.mjs` captured six PNGs in
`evidence/acceptance-2026-11-18/ui-controls/` at 1440 x 900 and 320 x 720. The
open menu was 184 x 100 px, contained three items and stayed inside the
viewport. Computed background was `rgb(51, 51, 51)` and item text was
`rgb(245, 245, 245)`. Selecting `500` left 12 synthetic rows visible. No console
or page errors occurred. One `net::ERR_ABORTED` per viewport was a locally
fulfilled screenshot-route request, not a server failure. These images were
captured and technically checked but not visually reviewed.

## Dashboard real-data verification and final gate run, 2026-11-18

Code commit `9f0c7bf291c7d8a33fa8452b1dd5d253656d7114` removed every
user-facing synthetic Dashboard value, filter, note and chart series.
Overview, Members and Loans now render only validated responses from
`GET /api/dashboard/reports`. Eight metrics and five charts are computed from
scoped database records; 25 unsupported panels return explicit `unavailable`
reasons.

A real sign-in challenge was created and consumed in the disposable
`aimscams_manual_audit_20261118` database. The issued session cookie was used
for the report request, which returned HTTP 200. Independent SQL aggregates
matched all 8/8 metrics and 5/5 charts. The sanitized result is
`evidence/acceptance-2026-11-18/dashboard-comparison/REAL_DATABASE_REPORT_VERIFICATION.json`.
No credential, OTP, cookie, token, customer name or financial value from that
session was recorded.

| Gate | Command / evidence | Result |
|---|---|---|
| Locked npm restore | `npm ci --ignore-scripts` | Pass, 78 packages, 0 vulnerabilities. `audit-dashboard-final-npm-ci.log` |
| Frontend lint | `npm run lint` | Pass, 89 files, no findings. `audit-dashboard-final-frontend-lint.log` |
| Frontend build and types | `npm run build` | Pass, 2150 modules. `audit-dashboard-final-frontend-build.log` |
| Browser and accessibility | `npm test` | Pass, 120/120 tests on desktop and 320px Chromium. `audit-dashboard-final-playwright.log` |
| npm dependency audit | `npm audit --audit-level=high` | 0 vulnerabilities. `audit-dashboard-final-npm-audit.log` |
| Secret-pattern scan | `npm run scan:secrets` | 321 tracked text files, 0 findings. `audit-dashboard-final-secret-scan.log` |
| Secret scan after final documentation edits | `npm run scan:secrets` | 323 tracked text files, 0 findings. The two extra files are the tracked dashboard report implementation and its test file. `audit-dashboard-final-secret-scan-after-final-docs.log` |
| NuGet advisories | `npm run check:advisories` | Pass for all four projects. `audit-dashboard-final-nuget-advisories.log` |
| Backend locked restores | `dotnet restore ... --locked-mode` with `C:\Users\atili\.dotnet\dotnet.exe` | Pass for tests and both integration projects. `audit-dashboard-final-backend-restore-*.log` |
| Backend tests | `dotnet test ... --configuration Release --no-restore` | 118/118 pass. `audit-dashboard-final-backend-tests.log` |
| Backend whitespace | `dotnet format whitespace ... --verify-no-changes --no-restore` | Pass for API, tests and both integration projects. `audit-dashboard-final-whitespace-*.log` |
| Isolated migration, backup and restore | `migration-recovery-verification.ps1` | Pass, 27 migrations, 40 tables, matching fingerprints, restore match `True`. `AUDIT_DASHBOARD_FINAL_MIGRATION_RECOVERY.json` |
| Real dashboard database comparison | `verify-dashboard-report.ps1` | Pass, report status 200, 8/8 metrics and 5/5 charts match direct SQL. `REAL_DATABASE_REPORT_VERIFICATION.json` |

`audit-dashboard-final-gate-summary.txt` records exit code 0 for every gate in
the final local sequence. The reporting integration passed locally against a
disposable PostgreSQL cluster. Bootstrap integration remains a remote-CI gate
because this Windows environment has no usable Linux pseudo-terminal. No push,
merge, deployment, production change, real financial transaction or real
notification was performed. The NO-GO decision is unchanged.

## Settings Products alignment, 2026-11-25

Commit: `eac99af` on `codex/aimscams-ui-redesign`, pushed to
`origin/codex/aimscams-ui-redesign`. Owner accepted the focused Products work
after browser review at `http://127.0.0.1:5173/settings/products`.

| Gate | Command / evidence | Result |
|---|---|---|
| Types | `npm run typecheck` | Pass |
| Focused lint | `npx biome lint src/settings/ProductsPage.tsx src/ui/systemWorkspaces.tsx src/ui/ResourceWorkspace.tsx --error-on-warnings` | Pass. Full `npm run lint` still reports 21 errors and 10 warnings in unrelated `DashboardPreview.tsx` and `CoaDialog.tsx`; no Products diagnostics. |
| Build | `npm run build` | Pass with the known Vite chunk-size warning |
| Whitespace | `git diff --check` on focused files | Pass; only known LF/CRLF warnings |
| Browser | All five Products tabs after hard reload | Expected headers, centered empty states and visible pagination. Loan provisioning shows `S/N`, `Name`, `Status`, `Actions`, `No records yet.` and `0 of 0 records`. Console clean after reload and tab interaction. |
| Independent audit | `aimscams-evidence-auditor`, read-only | YES, no blocking findings |
| Data safety | API read-only observation | No product data created, edited or deleted. No reference-system or real data transferred. |

Source evidence: `v3-settings-products.md`. Source fields absent from the local
API render `N/A`. The no-match search wording was verified in source but not
typed during the read-only audit. Source-empty-state wording and the Interest
rate `Add new` action were not changed because they were outside the agreed
column-definition scope.

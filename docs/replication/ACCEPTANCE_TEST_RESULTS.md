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

Screenshots were captured but not visually reviewed by the analyzing model;
the browser evidence above is DOM- and network-level, supplemented by the
desktop and 320px Playwright projects.

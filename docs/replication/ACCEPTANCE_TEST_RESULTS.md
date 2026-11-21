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

# A-06 — Transaction import correction

Acceptance run: 2026-11-18. Branch: `feature/staff-access`. Original audited
tree: `b5c774e542796c011a29f201b66752be71f70d19`. Independent audit remediation:
`092b731a158249b88063fef33212cd38575701a8`.

## Status matrix

| Status | Result | Evidence |
|---|---|---|
| SOURCE VERIFIED | Partial — page actions only | Live transaction-import page exposes `Upload Transaction` and `Transaction Template`. No source import endpoint, service or persistence path was observed. |
| IMPLEMENTED | Yes, honest read-only behavior | `src/ui/systemWorkspaces.tsx` now sets `sourceLabel: readOnlySource`, removes `newLabel: 'New transaction import'` and keeps `readOnly: true`. |
| AUTOMATED TESTED | Yes | `tests/helpers/expectations.ts` expects `readOnly` for `/import/transaction`. Fresh audit frontend suite: 116/116, including desktop and 320px projects, in `evidence/acceptance-2026-11-18/logs/audit-final-playwright.log`. |
| BROWSER VERIFIED | Yes | Existing Chrome session `pageId 6` rendered the expected heading and read-only source label with 0 console errors and no document-level horizontal overflow. Capture: `evidence/acceptance-2026-11-18/import-desktop.jpeg`. Earlier failed captures were preserved separately. |
| VISUALLY REVIEWED | No | The capture was technically checked but not visually inspected by a vision-capable reviewer. |
| BUSINESS APPROVED | No | Owner has not decided whether import should ever become local-editable. Q-005 remains open. |
| PRODUCTION CONFIGURATION VERIFIED | No | No import pipeline or production configuration exists. |

## Original defect

The committed tree showed the local data-source label and a
`New transaction import` create label while `readOnly: true` suppressed the
create control. `tests/helpers/expectations.ts` expected `source: 'local'`, so
the test encoded the mismatch instead of catching it.

## Applied correction

| File | Change |
|---|---|
| `src/ui/systemWorkspaces.tsx` | `transactionImport` now uses `readOnlySource`; the create label was removed. |
| `tests/helpers/expectations.ts` | `/import/transaction` now expects `source: 'readOnly'`. |
| `tests/system-workspaces.spec.ts` | Added exact source-aligned grid header coverage for five accounting/transaction workspaces. |

The correction does not add an import service, endpoint or file-processing
behavior. It removes a false implication that an import pipeline exists.

## Automated gate evidence

| Gate | Result | Log |
|---|---|---|
| Frontend lint | Pass, 85 files | `evidence/acceptance-2026-11-18/logs/acceptance-lint.log` |
| Frontend build and types | Pass, 2147 modules | `evidence/acceptance-2026-11-18/logs/acceptance-build.log` |
| Playwright | 110/110 pass | `evidence/acceptance-2026-11-18/logs/acceptance-tests.log` |
| npm audit | 0 vulnerabilities | `evidence/acceptance-2026-11-18/logs/acceptance-audit.log` |
| Locked npm restore | 78 packages, 0 vulnerabilities | `evidence/acceptance-2026-11-18/logs/acceptance-locked-restore.log` |
| Backend locked restore | Pass | `evidence/acceptance-2026-11-18/logs/acceptance-backend-restore.log` |
| Backend tests | 97/97 pass | `evidence/acceptance-2026-11-18/logs/acceptance-backend-tests.log` |
| Backend whitespace | Pass, both projects | `acceptance-backend-whitespace-api.log`, `acceptance-backend-whitespace-tests.log` |

These figures are the original closure run. The fresh audit run passed 116/116
frontend and 114/114 backend tests and is recorded in `ACCEPTANCE_TEST_RESULTS.md`
and `INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md`. The A-06 disposition is unchanged.

The default PATH resolves to a .NET host without an SDK; backend verification
used `C:\Users\atili\.dotnet\dotnet.exe`. The original PATH failure is preserved
in `acceptance-backend-restore-sdk-path-failure.log`. `global.json` was not
changed.

## Remaining dependencies

Owner disposition on Q-005. If editable import is required, source evidence,
upload rules, validation, authorization, idempotency, audit history and tests
must be supplied before implementation.

## Determination

**Implementation accepted as a truthful read-only fix; product behavior still
needs owner disposition.** This does not close the broader replication audit.

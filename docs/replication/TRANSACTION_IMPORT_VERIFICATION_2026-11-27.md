# Transaction and import verification — 2026-11-27, gate rerun 2026-11-28

Scope: local verification of A-02 transaction processing and A-06 transaction
import on branch `codex/aimscams-ui-redesign`. HEAD remained
`ca44344034335da2b0aca7aa2eddf2033884fe79` (`ca44344`). No commit, push, merge,
deployment, production migration or live financial transaction was performed in
this verification cycle. The SDK `10.0.404` was installed user-local at
`C:\Users\atili\AppData\Local\Microsoft\dotnet` with `-NoPath`; `global.json`
and system `PATH` were not changed.

"Verified" below means local automated or browser evidence with synthetic data.
It does not mean business acceptance or production readiness.

## Implemented behavior

### A-02 transaction processing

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
- `TransactionPostingService` creates drafts, allows only the maker to submit,
  rejects self-approval and self-rejection, posts only from
  `PENDING_APPROVAL`, writes a balanced journal and ledger balances in one
  transaction boundary, and records approval, rejection and reversal decisions.
  Approval of an already-posted transaction returns `409 Conflict` before the
  self-approval guard.
- Posting requires explicit ledger IDs. Create and approval both verify that
  every selected ledger is active and belongs to the institution. No financial
  mapping is inferred from transaction type or category.
- Journal lines are immutable records with journal, ledger, transaction and
  branch indexes. `GET /api/accounting/journal-lines` accepts `transactionId`.
- Idempotency uses a request fingerprint plus a unique institution and
  idempotency key. Source references are unique per institution.
- Reversal is a two-step approval workflow. The requester creates a
  `PENDING_APPROVAL` transaction with `ReversalOfId` set to the original
  transaction and `MakerUserId` set to the requester; no journal or balance
  effect is written until approval. Approval is denied when the approver is the
  requester or the original maker, requires a reason and duplicate-reversal
  checks, and then posts a mirrored transaction and journal with its own
  idempotency key.
- `FinancialTransaction` and `LedgerBalance` use PostgreSQL `xmin` concurrency
  tokens with `uint`, `ValueGeneratedOnAddOrUpdate()`, `IsConcurrencyToken()`,
  `HasColumnType("xid")` and `HasColumnName("xmin")`.
- Audit events carry `EntityType`, `EntityId` and `CorrelationId`, in addition
  to actor, institution, event name, outcome and source. Overlong metadata
  values are trimmed to the migration limits rather than rejected.
- Reconciliation is institution-wide only. Branch-scoped users are denied.
- Branch scope requires both the action permission and an authorized branch
  scope. Institution-wide access must be explicit. Transaction and import
  endpoints fail closed when permission or scope cannot be established.
- Amount-based approval thresholds are not implemented. The exact threshold
  policy remains an owner/source decision under `Q-009`.

### A-06 transaction import

- API routes are registered in `backend/Program.cs`:
  - `GET /api/imports/transactions/template`
  - `POST /api/imports/transactions`
  - `PATCH /api/imports/transactions/{batchId:guid}/rows/{rowId:guid}`
  - `POST /api/imports/transactions/{id:guid}/execute`
  - `GET /api/imports/transactions`
  - `GET /api/imports/transactions/{id:guid}`
- The upload endpoint parses the real uploaded CSV, applies a configurable
  column mapping, validates every row against active COA ledgers and existing
  source references, persists preview rows with row-level errors, and supports
  correction by `PATCH` followed by revalidation.
- Execution creates transactions through `TransactionPostingService.CreateAsync`
  and submits them with `SubmitAsync`. It does not post them directly and does
  not bypass approval, permissions, accounting validation, idempotency, branch
  scope or audit.
- Duplicate source references in a batch block execution with `409` until
  corrected. Source references already present in financial transactions are
  invalidated at preview and rechecked at execution.
- Mapped `Category`, `Reference`, `FeeMinorUnits` and `TaxMinorUnits` values are
  persisted on import rows and passed to created transactions. Blank fee and
  tax cells are parsed as zero. Non-zero fee or tax remains a validation error
  until an approved fee or tax ledger mapping exists; no mapping is invented.
- Import row status `IMPORTED` means the row produced a transaction in
  `PENDING_APPROVAL`. It does not mean the transaction was posted. The naming
  remains a product terminology question.
- Multipart upload is protected by ASP.NET Core antiforgery. The token endpoint
  is `GET /api/antiforgery/token`, the header name is
  `RequestVerificationToken`, and the cookie name is `.AimscamsCsrf`.
  `.DisableAntiforgery()` was not used.

## Rule reconciliation

Rule-by-rule disposition is recorded in
`A02_A06_RULE_RECONCILIATION_2026-11-27.md`. It preserves exact source values,
source status, independent agreement, implementation status, required code
changes, test requirements and remaining uncertainty. It places
`FAIL for final acceptance` only where the evidence supports it and retains the
production disposition as `NO-GO`.

## Automated gate results

| Gate | Result |
|---|---|
| `dotnet restore backend.transaction.integration/TransactionIntegration.csproj --locked-mode` | Pass |
| `dotnet format whitespace` for backend, backend.tests and transaction harness | Pass |
| Release build of `backend.tests/Aimscams.Enterprise.Api.Tests.csproj` | Pass, 0 warnings, 0 errors |
| Release build of `backend.transaction.integration/TransactionIntegration.csproj` | Pass, 0 warnings, 0 errors |
| Focused backend tests: `TransactionEndpointTests` | 21 passed, 0 failed |
| Complete backend test suite | 164 passed, 0 failed |
| `dotnet ef migrations has-pending-model-changes --no-build` | No changes since the last migration |
| `npm run check:advisories` | Pass for all four backend projects |
| `npm run lint` | Pass; checked 245 files, no fixes applied |
| `npm run build` | Pass; existing chunk-size warning only |
| `npm audit --audit-level=high` | Pass, 0 vulnerabilities |
| `npm run scan:secrets` | Pass; 546 tracked text files, 0 findings |
| Focused Playwright: `tests/transactions-workflow.spec.ts` and `tests/import-workflow.spec.ts` | 18 passed, 0 failed |
| Latest completed full Playwright suite | Post-copy and post-contrast-fix rerun: 224 passed, 0 failed, `FULL_PLAYWRIGHT_EXIT=0` (`14.0m`) |
| PostgreSQL transaction and reporting harnesses (local disposable database) | PASS; transaction and reporting harnesses each exited 0; see `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md` |

The focused transaction proof confirms `Save Draft` sends only
`POST /api/transactions`, while `Submit for Approval` sends
`POST /api/transactions` and `POST /api/transactions/{id}/submit` with balanced
explicit ledger lines. The focused import proof covers template download,
custom column mapping, actual upload body, preview, row correction via `PATCH`,
revalidation, execution, duplicate-source blocking and permission-aware
controls.

The Playwright specs are mock-based UI workflow coverage: they verify UI state
and request shape, not backend persistence, ledger correctness or production
behavior. Backend endpoint tests cover those flows with an in-memory database
and synthetic identity headers, not production PostgreSQL or live proxy
identity. Backend no-direct-posting evidence is in
`backend.tests/TransactionEndpointTests.cs`, not in the Playwright mock.

## 2026-11-28 gate rerun

The .NET gate sequence was run with `C:\Users\atili\.dotnet` on `PATH`. It
completed whitespace checks for the API, tests and harness, Release builds for
the tests and harness, the complete backend suite at 164 passed, and the
no-pending-model-changes check. All commands exited successfully.

The npm gate sequence completed lint, build, high-severity audit and secret
scan successfully. The build retained the pre-existing chunk-size warning; it
was not treated as a failure or removed by weakening configuration.

The NuGet advisory check initially errored because `dotnet` resolved to the
machine-wide `C:\Program Files\dotnet\dotnet.exe`, which has .NET runtimes but
no installed SDK. SDK `10.0.404` is present under both
`C:\Users\atili\AppData\Local\Microsoft\dotnet` and `C:\Users\atili\.dotnet`;
the advisory script supports a per-process `DOTNET` override. Re-running with
`$env:DOTNET` pointed at `C:\Users\atili\AppData\Local\Microsoft\dotnet\dotnet.exe`
returned `advisory_check=PASS` for all five projects, including
`backend.transaction.integration/TransactionIntegration.csproj`, exit code `0`.
No SDK was installed, no `global.json` change was made, and no global PATH or
system state was altered. This is an environment PATH-resolution issue, not a
code or dependency defect.

A first full Playwright rerun did not complete. It reported `Running 224 tests
using 1 worker` and emitted intermittent Vite proxy `ECONNREFUSED` warnings for
`/api/antiforgery/token`, then was terminated by the 1200-second command timeout
with exit code `143` before a final summary. No pass or fail result is claimed
from that attempt. A longer-timeout rerun was then executed and completed with
`224 passed (16.3m)`. The intermittent Vite `/api/antiforgery/token`
`ECONNREFUSED` warnings recurred but did not fail any test. The `224 passed`
result is a browser/mock-API run and does not prove PostgreSQL-backed behavior.

## Post-copy correction gate replay, 2026-11-28

The three stale-copy corrections and the mobile contrast fix were replayed after
the source changes. No test assertion was weakened to obtain a pass.

A full `npm test` run after the copy corrections but before the contrast fix
failed with `1 failed`, `223 passed (15.2m)` and `Exit code: 1`. The failing test
was `[mobile] › tests\accessibility.spec.ts:5:1 › foundation has no serious or
critical automated accessibility violations`. Axe reported a serious
`color-contrast` violation: foreground `#6b7785` on background `#eeeeef`,
`contrastRatio: 3.93`, expected `4.5:1`, target `.ui-app-state`, text
`One moment…`. The failure is preserved at
`C:\Users\atili\.local\share\opencode\shell\5bf447faa75825fa5cd2f32b5d287dda6bada68e\sh_2210c9411001dBJPPFf2w31Rdj.out`
(lines 300-377). The source fix changed `.ui-state` in `src/ui/ui.css` from
`var(--color-text-dim)` to the higher-contrast `var(--color-text-muted)`. The
axe assertion in `tests/accessibility.spec.ts` was unchanged.

Focused verification after the fix:

- Command: `npm test -- tests/accessibility.spec.ts --project=mobile`.
- Output: `1 passed (15.0s)` and `FOCUSED_ACCESSIBILITY_EXIT=0`.
- Log:
  `C:\Users\atili\.local\share\opencode\shell\5bf447faa75825fa5cd2f32b5d287dda6bada68e\sh_2211b3e2a001ky6PpyHHEgu7tl.out`.

Post-fix non-browser gates were rerun with exact exits:

| Command | Recorded output | Exit |
|---|---|---:|
| `npm run lint` | `Checked 245 files in 286ms. No fixes applied.` | `lint_EXIT=0` |
| `npm run build` | `✓ built in 10.78s`; pre-existing chunk-size warning only | `build_EXIT=0` |
| `npm audit --audit-level=high` | `found 0 vulnerabilities` | `audit_EXIT=0` |
| `npm run scan:secrets` | `scanned_tracked_text_files=546`; `secret_pattern_findings=0` | `secrets_EXIT=0` |
| `$env:DOTNET='C:\Users\atili\AppData\Local\Microsoft\dotnet\dotnet.exe'; npm run check:advisories` | `advisory_check=PASS` for all five projects | `advisories_EXIT=0` |
| `git diff --check` | No whitespace errors; LF/CRLF warnings only | `diffcheck_EXIT=0` |

Logs are in `C:\Users\atili\AppData\Local\Temp\opencode\final-gates-2026-11-28\`:
`lint.log`, `build.log`, `audit.log`, `secrets.log`, `advisories.log` and
`diffcheck.log`.

The final post-correction full browser rerun after the copy, contrast and final
online-transaction status-text corrections was `npm test` (`> playwright test`):

- `Running 224 tests using 1 worker`.
- `224 passed (15.2m)`.
- `FULL_PLAYWRIGHT_EXIT=0`.
- Started `2026-11-28T11:03:31.5451026+03:00`; finished
  `2026-11-28T11:18:45.4201949+03:00`.
- Log:
  `C:\Users\atili\.local\share\opencode\shell\5bf447faa75825fa5cd2f32b5d287dda6bada68e\sh_2212e47d3001wgqQgol7HVanwd.out`.
- This supersedes the earlier post-fix `224 passed (14.0m)` rerun logged in
  `sh_2211b9e8f001pzBtrQ8xePkHYE.out`.

Intermittent `[vite] http proxy error: /api/antiforgery/token` and
`Error: connect ECONNREFUSED 127.0.0.1:5042` messages appeared again but did
not fail any test. This remains browser/mock-API evidence, not PostgreSQL-backed
integration proof. The visual pack was recaptured after the CSS and final online
copy changes with `captured=27 failed=0 console_errors=0 min_root_text=321`,
`CAPTURE_EXIT=0`, `generated_at=2026-11-28T08:15:55.374Z` and
`STOPPED_PIDS=4544`; see `VISUAL_REVIEW_PACK_2026-11-28.md`. Capture is not
human visual approval.

A subsequent trial changed the capture harness to assert the final
`Submission unavailable.` wizard status. That trial could not reach the final
wizard step because the preceding client and account controls are disabled, so
it produced `captured=26 failed=1`, `CAPTURE_EXIT=1`. The assertion was reverted
rather than weakening the application or bypassing disabled controls; the final
status text is verified from source, and the harness remains limited to opening
the dialog for the captured image.

## PostgreSQL transaction harness

`backend.transaction.integration/` is implemented and wired into
`.github/workflows/ci.yml` as `Verify transactions against PostgreSQL`.

- The harness requires `GITHUB_ACTIONS=true`, `CI=true` and `CAMS_TEST_ADMIN`.
  It accepts only the disposable local database `aimscams_enterprise_test` on
  `127.0.0.1` or `localhost`, port `5432`.
- It creates schema `transaction_check_<guid>`, runs `Database.MigrateAsync()`
  inside that schema, executes the checks, and drops the schema in a `finally`
  block.
- Source inspection confirms checks for draft, submit, reject and approve;
  posted-approval `409`; maker self-approval denial; two-step reversal;
  branch-scope denial; idempotency; PostgreSQL `xmin` concurrency tokens; and
  import preview, correction, execution, approval and journal behavior.
- Locked restore, whitespace verification and Release build passed locally.
- The transaction harness was subsequently **executed locally** on 2026-11-28
  against isolated disposable PostgreSQL 17.10 database
  `aimscams_enterprise_test`. Guard variables were set per process only. It
  exited 0 and printed PASS for lifecycle, posted-approval conflict,
  self-approval denial, two-step reversal, branch-scope denial, idempotency,
  `xmin` token verification and A-06 preview/correction/execution through A-02.
- Two harness assertion defects were found and fixed: a `DateTimeOffset`
  precision comparison against PostgreSQL `timestamptz`, and a journal
  assertion that was not scoped to the fixture institution. Both were harness
  defects, not application defects. Details, exact commands, outputs and exit
  codes are in `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`.
- The reporting harness was also executed locally against the same disposable
  engine and exited 0. The bootstrap harness remains BLOCKED locally by its
  POSIX-only `pty.fork()` probe. CI runtime for any harness remains UNKNOWN;
  no workflow run was observed. Production PostgreSQL behavior remains UNKNOWN
  and no production connection was made.

## Independent evidence audit

An independent read-only audit was completed after the earlier gate set. Its
evidence is recorded in `A02_A06_EVIDENCE_AUDIT_2026-11-27.md`. The audit found
source support for the implemented workflows and found the governance records
then current internally consistent, but determined **FAIL for final
acceptance** because business policy, Finance integration, production controls,
security evidence and visual review remain open. Production acceptance remains
`NO-GO`. The audit predates the two-step reversal changes, PostgreSQL harness,
rule reconciliation matrix and 2026-11-28 gate reruns; a fresh independent
review was therefore required before acceptance.

A fresh `aimscams-evidence-auditor` review was attempted twice. The first
attempt reached the agent step limit before returning findings. The resumed
attempt completed without a text response. No independent report was received,
and silence was not treated as approval. The owner selected `qa-engineer` as
the replacement reviewer. Its read-only report is persisted in
`A02_A06_QA_REVIEW_2026-11-28.md` and was inspected by the orchestrator. It
found no contradiction in the nine review areas: posted-approval `409`,
two-step reversal, maker/checker separation, import no-direct-posting, branch
scope, `xmin` mapping, harness guards, CI wiring and docs consistency were
consistent with the governed records. The reviewer did not run tests or execute
the harness. It retained **FAIL for final acceptance** and **NO-GO** production
because the policy, Finance integration, harness runtime, production-control,
security-evidence and visual-review gaps remain open.

Three further read-only reviews were returned and preserved:
`INDEPENDENT_SECURITY_REVIEW_2026-11-28.md` (`BLOCKED for final acceptance`, no
confirmed exploitable endpoint authorization defect, audit immutability and
proxy/origin assumptions unresolved); `PRODUCTION_READINESS_REVIEW_2026-11-28.md`
(all requested A-03/B-017/Q-015 production gates returned FAIL, BLOCKED, NOT
TESTED or UNKNOWN); and `FRONTEND_API_REVIEW_2026-11-28.md` (`PASS for the
A-02/A-06 reviewed scope`, real API functions found, no production mock/fake
data path found). None of these reviewers executed tests or browser sessions.
The frontend review's three non-blocking stale-copy findings were corrected in
`src/accounts/ChartOfAccountsPage.tsx`, `src/accounts/OnlineTransactionsPage.tsx`
and the matching `tests/system-workspaces.spec.ts` expectation. The subsequent
full browser run exposed a serious mobile contrast defect in the shared loading
state; it was fixed in `src/ui/ui.css` without weakening the axe assertion. The
failed run, focused rerun, post-fix gate replay and final full `224 passed`
rerun are recorded above.

## Current limitations

- A-02 and A-06 are locally implemented and locally tested, not business
  accepted or production accepted.
- `Q-009` remains open: exact approval thresholds, source justification for
  maker-checker, reversal, fee and ledger policy details still require owner or
  source approval. The implementation uses explicit ledger selections and
  balanced lines rather than invented product-to-ledger mappings. The exact
  role-to-permission mapping for a “manager” or “administrator” reversal
  approver remains subject to Management approval; the current code reuses
  `transactions.reverse` and `transactions.approve`.
- A-04 integration against the live Finance-approved COA, tax rules and
  inter-branch mappings is still unproven.
- A-03 production migration provenance, backup evidence, rollback procedure,
  change window, named approver and DBA sign-off remain open.
- Production CSRF origin, reverse-proxy, cookie and TLS behavior remain
  unverified.
- Human visual review of the captured image evidence remains open. A fresh
  27-image desktop/320px mock-API review pack was captured on 2026-11-28 and is
  recorded in `VISUAL_REVIEW_PACK_2026-11-28.md`; capture is not human approval.
- PostgreSQL transaction and reporting harness runtime evidence is now
  **PASS locally** against a disposable database. CI runtime for any harness and
  production PostgreSQL behavior remain UNKNOWN; bootstrap runtime is BLOCKED
  locally and UNKNOWN in CI.
- A fresh independent review has now been completed by `qa-engineer` after two
  failed `aimscams-evidence-auditor` attempts. It found no contradiction in the
  nine review areas and is recorded in `A02_A06_QA_REVIEW_2026-11-28.md`. The
  reviewer did not replay tests or execute the harness.
- Production acceptance remains `NO-GO`.

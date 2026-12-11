# Import duplicate-ledger-code guard — 2026-11-28

This record documents the fail-safe added after Finance-configuration discovery
found two active seed ledgers with code `3401` while transaction import treated
ledger code as a unique key. The guard prevents an ambiguous configuration from
being silently reduced to one ledger or causing an unhandled dictionary error.
It does not choose a ledger identity rule or alter the approved seed values.

## Technical boundary

The approved COA uniqueness identity remains an `OWNER DECISION REQUIRED` item in
`FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md`. This change only
makes the existing code-keyed import path safe:

- Preview, row correction, and execution load active institution ledgers through
  one helper.
- If more than one active ledger shares a code, the request is rejected with an
  explicit message listing up to five duplicate codes.
- No ledger is selected from an ambiguous set.
- No seeded Finance value is changed.
- No financial rule, fee rate, tax rate, ledger mapping, or period rule is
  invented.

## Files changed

- `backend/Transactions/TransactionImportService.cs`
  - Replaced three `ToDictionaryAsync(Code)` calls with
    `LoadActiveLedgersAsync`.
  - Added duplicate-code detection and a bounded error message.
  - Preview failure returns HTTP 400 through the existing error contract.
  - Row correction and execution failures return HTTP 409 and audit
    `conflict` outcomes through existing failure paths.
- `backend.tests/TransactionEndpointTests.cs`
  - Added three focused tests for preview, execution, and row correction.
  - Added a reusable `PostImportPreviewAsync` helper.

## Exact error

```text
Active ledger codes are configured more than once: 1000. Resolve the configuration before importing.
```

The error names the duplicated synthetic test code in tests. Production or
Finance codes were not accessed.

## Verification command

```powershell
$dotnet='C:\Users\atili\AppData\Local\Microsoft\dotnet\dotnet.exe'
& $dotnet format whitespace backend/Aimscams.Enterprise.Api.csproj --verify-no-changes --no-restore
& $dotnet format whitespace backend.tests/Aimscams.Enterprise.Api.Tests.csproj --verify-no-changes --no-restore
& $dotnet test backend.tests/Aimscams.Enterprise.Api.Tests.csproj --configuration Release --no-restore
& $dotnet format whitespace backend.transaction.integration/TransactionIntegration.csproj --verify-no-changes --no-restore
$env:GITHUB_ACTIONS='true'
$env:CI='true'
$env:CAMS_TEST_ADMIN='Host=127.0.0.1;Port=5432;Database=aimscams_enterprise_test;Username=postgres;Password=synthetic-ci-password'
& $dotnet run --project backend.transaction.integration/TransactionIntegration.csproj --configuration Release --no-restore
```

Logs:
`C:\Users\atili\AppData\Local\Temp\opencode\duplicate-ledger-guard-final-2026-11-28\`.

## Observed result

```text
Passed!  - Failed:     0, Passed:   167, Skipped:     0, Total:   167, Duration: 51 s - Aimscams.Enterprise.Api.Tests.dll (net10.0)
PASS: Draft/submit/approve/reject verified against PostgreSQL.
PASS: Transaction and journal numbering uniqueness verified against PostgreSQL.
PASS: Posted-approval conflict verified against PostgreSQL.
PASS: Maker self-approval denial verified against PostgreSQL.
PASS: Two-step reversal verified against PostgreSQL.
PASS: Branch-scope denial verified against PostgreSQL.
PASS: Create and reversal idempotency verified against PostgreSQL.
PASS: PostgreSQL xmin concurrency token verified.
PASS: A-06 preview/correction/execution through A-02 verified against PostgreSQL.
PASS: PostgreSQL transaction integration harness completed.
FORMAT_API_EXIT=0
FORMAT_TESTS_EXIT=0
BACKEND_TESTS_EXIT=0
FORMAT_HARNESS_EXIT=0
HARNESS_EXIT=0
STARTED=2026-11-28T12:12:27.3158908+03:00
```

An earlier run against the same functional change returned `FORMAT_API_EXIT=0`,
`FORMAT_TESTS_EXIT=0`, `BACKEND_TESTS_EXIT=0`, and `167` passing tests. The final
rerun covered a subsequent test-helper disposal cleanup. `git diff --check`
returned `DIFFCHECK_EXIT=0`; only line-ending normalization warnings were shown.

## Classification

| Claim | Evidence class | Outcome | Boundary |
|---|---|---|---|
| Preview rejects ambiguous active ledger codes. | VERIFIED | `IMPLEMENTED AND TESTED` | Synthetic in-memory backend test. |
| Row correction rejects ambiguous active ledger codes without changing the row. | VERIFIED | `IMPLEMENTED AND TESTED` | Synthetic in-memory backend test. |
| Execution rejects ambiguous active ledger codes before creating transactions. | VERIFIED | `IMPLEMENTED AND TESTED` | Synthetic in-memory backend test. |
| Existing import lifecycle remains intact with unique active codes. | VERIFIED | `IMPLEMENTED AND TESTED` | 167/167 backend tests and 10/10 PostgreSQL harness PASS lines. |
| Duplicate `3401` identity rule. | UNKNOWN | `OWNER DECISION REQUIRED` | The guard rejects ambiguity; it does not resolve the approved identity. |
| Production behavior. | UNKNOWN | `EXTERNAL EVIDENCE REQUIRED` | No production connection or authorization. |

## Disposition

This closes the locally controllable crash/ambiguity defect. It does not change
`FAIL for final acceptance` or production `NO-GO`.

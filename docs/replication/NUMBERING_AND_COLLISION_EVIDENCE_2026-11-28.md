# Numbering and collision evidence — 2026-11-28

This record documents the local PostgreSQL numbering checks added to the
transaction integration harness. It is implementation and test evidence only.
It does not establish business acceptance, production behavior, or a concurrent
allocation-race test.

## Change made

`backend.transaction.integration/Program.cs` now calls `VerifyNumberingAsync`
from `TransactionHarness.RunAsync`. That check:

1. Reads the EF model and asserts unique indexes on
   `(InstitutionId, Number)` for both `FinancialTransaction` and `JournalEntry`.
2. Creates two synthetic submitted transactions in one isolated schema and
   asserts numbers `TXN-000001` and `TXN-000002`.
3. Approves both and asserts journal numbers `JE-000001` and `JE-000002`.
4. Attempts a direct duplicate transaction number insert with unique source
   reference and idempotency key; PostgreSQL must reject it with SQL state
   `23505`.
5. Attempts a direct duplicate journal number insert with a different
   transaction ID; PostgreSQL must reject it with SQL state `23505`.

The direct collision asserts verify database constraint behavior. The harness
does not concurrently invoke two allocation paths at the same instant, so this
evidence is not a simultaneous double-allocation race test. Separate `xmin`
coverage in the same harness verifies stale-context update rejection.

## Command

```powershell
$dotnet='C:\Users\atili\AppData\Local\Microsoft\dotnet\dotnet.exe'
& $dotnet format whitespace backend.transaction.integration/TransactionIntegration.csproj --verify-no-changes --no-restore
$env:GITHUB_ACTIONS='true'
$env:CI='true'
$env:CAMS_TEST_ADMIN='Host=127.0.0.1;Port=5432;Database=aimscams_enterprise_test;Username=postgres;Password=synthetic-ci-password'
& $dotnet run --project backend.transaction.integration/TransactionIntegration.csproj --configuration Release --no-restore
```

Environment: local disposable PostgreSQL 17 at `127.0.0.1:5432`, database
`aimscams_enterprise_test`. The harness creates a fresh `transaction_check_*`
schema and drops it in `finally`. No production database or live financial data
was used.

Logs: `C:\Users\atili\AppData\Local\Temp\opencode\numbering-collision-2026-11-28\`.

## Observed output

```text
FORMAT_EXIT=0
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
HARNESS_EXIT=0
STARTED=2026-11-28T12:02:23.2542925+03:00
```

## Classification

| Claim | Evidence class | Outcome | Boundary |
|---|---|---|---|
| Transaction and journal unique indexes exist in the EF model. | VERIFIED | `IMPLEMENTED AND TESTED` | Model assertion in the harness. |
| Sequential numbering produced `TXN-000001`/`TXN-000002` and `JE-000001`/`JE-000002` in the isolated schema. | VERIFIED | `IMPLEMENTED AND TESTED` | Local synthetic fixture only. |
| Duplicate transaction and journal numbers are rejected by PostgreSQL unique constraints. | VERIFIED | `IMPLEMENTED AND TESTED` | Direct duplicate insert attempt; not a concurrent allocation race. |
| Stale-context update is rejected by PostgreSQL `xmin`. | VERIFIED | `IMPLEMENTED AND TESTED` | Separate existing harness check. |
| CI harness runtime. | UNKNOWN | `NOT TESTED` | No observed workflow run. |
| Production numbering behavior. | UNKNOWN | `EXTERNAL EVIDENCE REQUIRED` | No production connection or authorization. |

## Disposition

This evidence closes the locally controllable numbering-collision gap. It does
not change `FAIL for final acceptance` or production `NO-GO`.

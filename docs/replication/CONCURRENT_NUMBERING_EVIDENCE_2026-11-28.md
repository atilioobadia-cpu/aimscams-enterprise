# Concurrent numbering evidence — 2026-11-28

This record closes the locally testable part of the simultaneous transaction
number allocation question. It adds an isolated high-concurrency check to the
disposable PostgreSQL harness. It does not alter the allocator or claim gapless
numbering.

## Boundary

The current allocator in `backend/Transactions/TransactionPostingService.cs:562-573`
counts existing rows and derives `TXN-00000n` or `JE-00000n`. A simultaneous
allocation can therefore produce the same candidate number. The existing unique
index prevents duplicate persistence. The added harness verifies that safety
property under concurrent invocations.

This test does **not** prove:

- gapless numbering after rejected allocations;
- automatic retry after a unique-constraint rejection;
- production behavior;
- journal-number allocation under approval concurrency.

Whether gapless or retry behavior is required remains an owner/QA acceptance
question. The technical safety property of no duplicate accepted numbers is now
verified locally.

## Change

`backend.transaction.integration/Program.cs`:

- `RunAsync` calls `VerifyConcurrentNumberingAsync` after
  `VerifyNumberingAsync`.
- The new check starts eight simultaneous `CreateAsync` calls against one
  synthetic institution, each with its own `EnterpriseDbContext`, unique source
  reference and unique idempotency key.
- Any rejected call must be a `DbUpdateException` backed by PostgreSQL SQL state
  `23505`.
- Accepted numbers must be distinct, must match persisted numbers, and no
  journal entry may be created for the draft-only fixtures.

## Verification command

```powershell
$dotnet='C:\Users\atili\AppData\Local\Microsoft\dotnet\dotnet.exe'
& $dotnet format whitespace backend.transaction.integration/TransactionIntegration.csproj --verify-no-changes --no-restore
$env:GITHUB_ACTIONS='true'
$env:CI='true'
$env:CAMS_TEST_ADMIN='Host=127.0.0.1;Port=5432;Database=aimscams_enterprise_test;Username=postgres;Password=synthetic-ci-password'
& $dotnet run --project backend.transaction.integration/TransactionIntegration.csproj --configuration Release --no-restore
```

Logs:
`C:\Users\atili\AppData\Local\Temp\opencode\concurrent-numbering-2026-11-28\`.

## Observed result

```text
PASS: Draft/submit/approve/reject verified against PostgreSQL.
PASS: Transaction and journal numbering uniqueness verified against PostgreSQL.
PASS: 8 simultaneous transaction-number allocations produced no duplicate numbers against PostgreSQL (6 accepted, 2 unique-constraint rejections).
PASS: Posted-approval conflict verified against PostgreSQL.
PASS: Maker self-approval denial verified against PostgreSQL.
PASS: Two-step reversal verified against PostgreSQL.
PASS: Branch-scope denial verified against PostgreSQL.
PASS: Create and reversal idempotency verified against PostgreSQL.
PASS: PostgreSQL xmin concurrency token verified.
PASS: A-06 preview/correction/execution through A-02 verified against PostgreSQL.
PASS: PostgreSQL transaction integration harness completed.
FORMAT_EXIT=0
HARNESS_EXIT=0
STARTED=2026-11-28T12:16:34.9490471+03:00
```

The 6/2 split is an observed run, not a required ratio. The assertions accept
any split with at least one success, distinct accepted numbers, and only
`23505` failures.

## Classification

| Claim | Evidence class | Outcome | Boundary |
|---|---|---|---|
| No duplicate transaction number was accepted under eight simultaneous allocations. | VERIFIED | `IMPLEMENTED AND TESTED` | Disposable local PostgreSQL with synthetic records. |
| All rejected concurrent allocations were PostgreSQL unique violations. | VERIFIED | `IMPLEMENTED AND TESTED` | Observed run; no other failure class was accepted. |
| Gapless numbering or automatic retry under collision. | UNKNOWN | `OWNER DECISION REQUIRED` if acceptance requires it | Not implemented and not claimed. |
| Production concurrent allocation behavior. | UNKNOWN | `EXTERNAL EVIDENCE REQUIRED` | No production connection or authorization. |

## Disposition

The previously `NOT TESTED` simultaneous allocation safety check is now locally
verified. The unresolved question is limited to whether the business requires
gapless or retrying allocation. `FAIL for final acceptance` and production
`NO-GO` remain unchanged.

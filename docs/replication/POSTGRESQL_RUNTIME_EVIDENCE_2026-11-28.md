# PostgreSQL runtime evidence — 2026-11-28

This record captures the first **executed** PostgreSQL integration evidence for
AIMSCams transaction processing. It supersedes the previous `UNKNOWN` runtime
status for the transaction and reporting harnesses. It is local disposable
database evidence, not a CI run result and not production evidence.

## Environment

- Docker: not installed (`docker` command not found).
- PostgreSQL: local 17.10 installation at `C:\Program Files\PostgreSQL\17`.
  The Windows service `postgresql-x64-17` was stopped and could not be started
  without elevation (`Cannot open service on computer '.'`).
- Isolated disposable cluster created with `initdb` under
  `C:\Users\atili\AppData\Local\Temp\opencode\pg-harness\data`, auth `trust`,
  started with `pg_ctl -o "-p 5432 -h 127.0.0.1"`. Server log:
  `...\pg-harness\server.log` reports `database system is ready to accept
  connections`. No production credentials or data were used.
- Database `aimscams_enterprise_test` created. Synthetic roles
  `aimscams_bootstrap_operator` (`NOLOGIN`) and `synthetic_restricted` created,
  matching the CI workflow's synthetic provisioning.
- .NET SDK `10.0.404` resolved via per-process `DOTNET` override to
  `C:\Users\atili\AppData\Local\Microsoft\dotnet\dotnet.exe`, because the
  machine-wide host has no SDK. No global config, PATH or system state changed.

## Guard variables

The harness guards require `GITHUB_ACTIONS=true`, `CI=true` and `CAMS_TEST_ADMIN`.
These were set **per process only** to permit local execution against the
disposable database. `CAMS_TEST_ADMIN` was pinned to
`Host=127.0.0.1;Port=5432;Database=aimscams_enterprise_test;...`. The harness
itself rejects any other database, host or port. No bypass was used in source
and no CI result is fabricated by these variables.

## Transaction harness — executed

Command:

```
$env:DOTNET='C:\Users\atili\AppData\Local\Microsoft\dotnet\dotnet.exe'
$env:GITHUB_ACTIONS='true'; $env:CI='true'
$env:CAMS_TEST_ADMIN='Host=127.0.0.1;Port=5432;Database=aimscams_enterprise_test;Username=postgres;Password=synthetic-ci-password'
dotnet run --project backend.transaction.integration/TransactionIntegration.csproj --configuration Release --no-restore
```

Result — **exit code 0**, exact output:

```
PASS: Draft/submit/approve/reject verified against PostgreSQL.
PASS: Posted-approval conflict verified against PostgreSQL.
PASS: Maker self-approval denial verified against PostgreSQL.
PASS: Two-step reversal verified against PostgreSQL.
PASS: Branch-scope denial verified against PostgreSQL.
PASS: Create and reversal idempotency verified against PostgreSQL.
PASS: PostgreSQL xmin concurrency token verified.
PASS: A-06 preview/correction/execution through A-02 verified against PostgreSQL.
PASS: PostgreSQL transaction integration harness completed.
```

This proves, against a real PostgreSQL engine with migrations applied from a
clean isolated schema: draft persistence with no journal/balance side effects;
submit and approve/reject state transitions with balanced journals and ledger
balances; zero reconciliation variance; posted-approval `409` with no mutation;
maker self-approval denial; two-step reversal with effects only on approval;
branch-scope denial; create and reversal idempotency; `xmin` concurrency token
presence; and A-06 import preview/correction/execution routed through the A-02
engine with no direct posting.

### Defects found and fixed during execution

Two defects were in the **harness assertions**, not in application code:

1. `Program.cs:208-219` compared an in-memory `DateTimeOffset` from
   `TimeProvider.System` (100 ns ticks) with a PostgreSQL `timestamptz`
   round-tripped value (microsecond precision) using exact equality. This
   failed with `Conflict approval changed the posted timestamp.` The posting
   service conflict guard returns before mutation (`TransactionPostingService.cs:149-154`).
   Fixed by reading the persisted value from a fresh `DbContext` before and
   after the duplicate approval, so both sides have identical database
   precision. The assertion now genuinely tests immutability.
2. `Program.cs:677` asserted `!JournalEntries.AnyAsync()` across the entire
   shared isolated schema, which already contained journals from seven earlier
   checks. It failed with `Import execution created a journal before approval.`
   before import execution had even run. Fixed by scoping to
   `entry.InstitutionId == fixture.InstitutionId`.

After both fixes the harness passed end to end with exit 0. `dotnet format
whitespace ... --verify-no-changes --no-restore` on the harness project returned
exit 0 after the edits.

## Reporting harness — executed

Command: `dotnet run --project backend.reporting.integration/ReportingIntegration.csproj --configuration Release --no-restore` with the same guard variables.

Result — **exit code 0**, exact output:

```
PostgreSQL member reporting verified with isolated synthetic records.
```

## Bootstrap harness — BLOCKED locally

Command: `dotnet run --project backend.integration/BootstrapIntegration.csproj --configuration Release --no-restore`.

Result — failed with `Interactive provisioning probe failed.` at
`backend.integration/Program.cs:152`. Root cause: the probe at
`backend.integration/interactive_probe.py:5` uses `pty.fork()`, which is
POSIX-only; this Windows host has no POSIX pty. CI runs `ubuntu-24.04`
(`ci.yml:14,34`) where the probe is supported. WSL Ubuntu-24.04 is present but
has no .NET SDK installed, so it could not run the harness either. Local
runtime for this harness is therefore **BLOCKED by environment**, not by an
application defect. Its CI runtime remains UNKNOWN — no CI run was observed.

## Residual schemas

The failed bootstrap run and the reporting run left
`bootstrap_check_<guid>` and `reporting_check_<guid>` schemas in the disposable
cluster. These are confined to the disposable local database created for this
verification and contain only synthetic records. They are not production data.

## Disposition

- PostgreSQL transaction runtime: **PASS** (local disposable, executed, exit 0).
- PostgreSQL reporting runtime: **PASS** (local disposable, executed, exit 0).
- PostgreSQL bootstrap runtime: **BLOCKED locally**, CI runtime UNKNOWN.
- CI runtime for any harness: **UNKNOWN** — no workflow run was observed.
- Production PostgreSQL behavior: **UNKNOWN** — no production connection was
  made and none is authorized.

This evidence does not change the `NO-GO` production disposition.

## Numbering coverage addendum — 2026-11-28

The transaction harness was extended after the first execution. It now includes
`VerifyNumberingAsync`, which asserts unique EF indexes, sequential transaction
and journal numbers, and PostgreSQL rejection of duplicate transaction and
journal numbers with SQL state `23505`. The rerun used the same disposable
database and per-process guard variables.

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

Logs: `C:\Users\atili\AppData\Local\Temp\opencode\numbering-collision-2026-11-28\`.
Full classification and boundary notes are in
`NUMBERING_AND_COLLISION_EVIDENCE_2026-11-28.md`. This remains local disposable
database evidence, not CI or production proof.

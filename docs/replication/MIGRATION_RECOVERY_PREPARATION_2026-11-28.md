# Migration and recovery preparation — 2026-11-28

This record separates local isolated rehearsal evidence from production
migration and recovery readiness. It does not authorize a production migration,
backup, restore, or deployment. A-03 production readiness remains
`EXTERNAL EVIDENCE REQUIRED`; production acceptance remains `NO-GO`.

## Status separation

| Area | Evidence class | Outcome | Reason |
|---|---|---|---|
| Local isolated zero-state migration | VERIFIED local | `TECHNICALLY VERIFIED` | Current tree contains 32 EF migration files; the transaction harness migrated a fresh disposable schema and exited 0. |
| Local isolated backup and restore rehearsal | VERIFIED local | `TECHNICALLY VERIFIED` | A disposable reporting schema was dumped, restored under a new schema, and compared. Counts and normalized schema SQL matched. |
| Rollback definition in source | VERIFIED local | `IMPLEMENTED AND TESTED` at source level | All 32 migration files contain `protected override void Down`. This is not a production rollback rehearsal. |
| Production migration provenance | UNKNOWN | `EXTERNAL EVIDENCE REQUIRED` | No production apply history, DBA attestation, or authoritative source-database provenance was supplied. |
| Production backup and recovery | UNKNOWN | `EXTERNAL EVIDENCE REQUIRED` | No production backup record, restore rehearsal, retention policy, or recovery owner evidence was supplied. |
| Production rollback and change control | UNKNOWN | `EXTERNAL EVIDENCE REQUIRED` | No change window, named operational approver, rollback decision, or DBA sign-off was supplied. |

## Current local inventory

Command: count non-designer migration files.

```powershell
Get-ChildItem 'backend\Migrations\*.cs' -File |
  Where-Object { $_.Name -notlike '*.Designer.cs' -and $_.Name -ne 'EnterpriseDbContextModelSnapshot.cs' } |
  Sort-Object Name
```

Observed: `MIGRATION_COUNT=32`. The set runs from
`20261114131310_InitialStaffIdentity` through
`20261127064957_AddTransactionProcessing`. The older
`A03_DATABASE_MIGRATION_READINESS.md` and `ACCEPTANCE_REGISTER.md` figures of
27 migrations and 40 tables describe the 2026-11-18 baseline and are stale for
the current uncommitted tree.

Rollback source check: `MIGRATIONS=32`, `MISSING_DOWN=0`.

`backend.tests/MigrationCoverageTests.cs:14-52` verifies that the generated
fresh-database script contains the required identity, audit, client, loan,
transaction, import, and audit-column artifacts. It does not prove production
provenance.

## Isolated restore rehearsal executed 2026-11-28

Environment: local disposable PostgreSQL 17 at `127.0.0.1:5432`, database
`aimscams_enterprise_test`, synthetic schemas only. No production database or
persistent project database was changed.

Source schema: `reporting_check_c1677c4543b04928aa3c8fd17253c7e2`.
Restored schema: `restore_rehearsal_f4a7fe5af07f490186fc09fc9cdfaa9d`.

Commands used `pg_dump.exe`, `psql.exe`, and a text replacement of the source
schema name to the target schema name. Logs are in
`C:\Users\atili\AppData\Local\Temp\opencode\restore-rehearsal-2026-11-28\`.

Observed comparison:

```text
  target  | tables | migrations | clients
----------+--------+------------+---------
 source   |     51 |         32 |       3
 restored |     51 |         32 |       3
```

`COMPARE_EXIT=0`.

A normalized schema-SQL comparison initially differed only in the random
`\restrict` and `\unrestrict` tokens emitted by `pg_dump`. After excluding those
lines:

```text
SOURCE_SHA256=2DC97E131BA01C14225253BD89F3CD2C6B49C0F14F3C69185B245FF110C0630C
RESTORED_NORMALIZED_SHA256=2DC97E131BA01C14225253BD89F3CD2C6B49C0F14F3C69185B245FF110C0630C
MATCH=True
```

This proves that this disposable schema could be dumped and recreated with the
same observed table/migration/data counts and normalized schema SQL. It is not
a production backup restore.

## Provenance observations

- `backend/Migrations/20261124090000_AddInterBranchLedgerSetting.cs` has git
  history: `60db6a3 Persist inter-branch ledger accounting setting`.
- `backend/Migrations/20261116151357_AuthSecuritySessions.cs` has git history:
  `c2bd756`, `9baec3a`, `d536783`.
- `backend/Migrations/20261127064957_AddTransactionProcessing.cs` returned no
  `git log --follow` entry; it is currently untracked in the preserved working
  tree.
- No production `__EFMigrationsHistory` record or DBA-signed apply record was
  supplied.

## Bootstrap limitation

The `backend.integration` bootstrap harness remains blocked locally by
`Interactive provisioning probe failed.` because `interactive_probe.py` uses
POSIX-only `pty.fork()` on Windows. CI runtime remains `UNKNOWN`; no observed
workflow run is in the evidence pack. This does not change the successful
transaction and reporting harness results against the disposable PostgreSQL
database.

## Required external evidence

| Owner | Exact evidence | Why it remains open |
|---|---|---|
| DBA / change manager | Production migration apply history or DBA attestation and authoritative migration provenance | Local file history cannot establish what was applied to production. |
| DBA / platform owner | Production backup record, restore rehearsal, retention/WORM configuration, and integrity verification | Disposable synthetic restore is not production recovery proof. |
| Change manager | Approved change window, rollback decision, named approver, and explicit production authorization | No production change was authorized or performed. |
| CI owner | Observed harness workflow run ID, logs, and result | Configuration and local execution do not prove CI runtime. |

## Disposition

Local migration and recovery preparation is `TECHNICALLY VERIFIED`. Production
migration readiness, production recovery readiness, and production change
authorization remain `EXTERNAL EVIDENCE REQUIRED`. This record preserves
`D-035` and does not change A-03 acceptance.

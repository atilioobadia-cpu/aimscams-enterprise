# A-03 — Database migration and recovery readiness

Acceptance run: 2026-11-18. Branch: `feature/staff-access`. Audited tree:
`b5c774e542796c011a29f201b66752be71f70d19` plus the tested acceptance fixes.

## Status matrix

| Status | Result | Evidence |
|---|---|---|
| SOURCE VERIFIED | No | The live Wakandi database was not accessible; no source database migration or backup evidence was obtained. |
| IMPLEMENTED | Yes, local | 26 EF Core migrations exist, from `20261114131310_InitialStaffIdentity` to `20261117190000_AddMissingLoanAccountTables`. `dotnet ef migrations has-pending-model-changes` reported no pending changes. |
| AUTOMATED TESTED | Yes, local | `backend.tests/MigrationCoverageTests.cs:12-37` verifies required tables and ordering in the generated script. Backend suite: 97/97 pass. Whitespace and locked restore pass. |
| BROWSER VERIFIED | Not applicable | Database readiness is not a browser workflow. |
| VISUALLY REVIEWED | Not applicable | No visual artifact is part of this gate. |
| BUSINESS APPROVED | No | No DBA sign-off and no production migration window, rollback plan or recovery owner were supplied. |
| PRODUCTION CONFIGURATION VERIFIED | No | Production apply/rollback history and backup records are unavailable. |

## Isolated rehearsal result

Evidence: `evidence/acceptance-2026-11-18/logs/migration-recovery-verification.json`
(copied unchanged from the temporary verification run).

| Measure | Result |
|---|---|
| Fresh migration database | `aimscams_migration_verify_20261118095545` |
| Restore database | `aimscams_restore_verify_20261118095545` |
| Model check | Exit 0; "No changes have been made to the model since the last migration." |
| Applied migrations | 26 |
| Application tables | 40 |
| First / last migration | `20261114131310_InitialStaffIdentity` / `20261117190000_AddMissingLoanAccountTables` |
| Schema fingerprint (migrate) | `494508ca72cf906c91bc0d9fdeb023de6ec7d4e242e04f95c967f639f946e2c8` |
| Backup | Custom-format, 92,781 bytes, `pg_dump` exit 0 |
| Restore | `pg_restore` exit 0, matching schema fingerprint and matching table counts |
| Restore match | `True` |

The earlier failed quoting attempt and its log were preserved separately and
were not used as a passing result.

## Read-only production-like inspection

- `aimscams_enterprise_dev`: 40 application tables; the runtime role has
  SELECT, INSERT, UPDATE and DELETE on all 40; no `__EFMigrationsHistory`.
- `aimscams_enterprise_test`: 0 application tables; no runtime grants; no
  `__EFMigrationsHistory`.
- No database schema, data, role or configuration was changed during the
  acceptance audit. The isolated rehearsal used separate temporary databases.

## Why this is not production acceptance

A passing zero-state rehearsal proves the migration chain is internally
consistent. It does not prove that the existing dev/production schema came from
that chain, that production backups are recoverable, or that an approved
rollback path exists. The missing history table in the dev database keeps
migration provenance unverified.

## Remaining dependencies

1. Production migration apply/rollback record or DBA attestation.
2. Production backup/restore evidence with an approved recovery plan.
3. Explicit authorization for any production change.
4. A production migration window and rollback decision.

## Determination

**Not accepted for production.** Implementation and isolated recovery evidence
pass; production provenance and DBA sign-off do not exist.

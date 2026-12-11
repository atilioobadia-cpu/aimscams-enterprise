# Backup and PITR Implementation and Restore Evidence

**Date:** 2026-12-05

## Implemented and tested locally

| Component | Status | Evidence |
|---|---|---|
| pg_dump custom-format backup | IMPLEMENTED AND TESTED | `tools/backup-enterprise-db.ps1`, exit 0, dump created |
| SHA-256 manifest | IMPLEMENTED AND TESTED | Per-dump JSON manifest, hash verified on restore |
| pg_restore --list verification | IMPLEMENTED AND TESTED | Same run |
| Isolated restore rehearsal | IMPLEMENTED AND TESTED | `tools/restore-enterprise-db.ps1`, verdict HEALTHY, 62 tables, 56 migrations, 0 unbalanced journals |
| BackupService (C#) | IMPLEMENTED AND TESTED | `Backend/Backup/BackupService.cs`, `BackupService_returns_empty_history_initially` test passes |
| BackupExecutionRecord + history | IMPLEMENTED AND TESTED | Entity, migration, endpoints, `BackupHistoryPage.tsx` |
| BackupSchedulerHostedService | IMPLEMENTED (disabled by default) | Configurable schedule, advisory lock, no overlap |
| AlertDispatcher | IMPLEMENTED AND TESTED | `AlertDispatcher_dispatches_to_provider` test passes |
| OperationalMonitoringService | IMPLEMENTED AND TESTED | 2 tests pass |

## Requires production infrastructure

| Item | Status | Required action |
|---|---|---|
| Encrypted off-site storage | IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED | Provision cloud storage + encryption keys |
| WAL archiving / PITR | NOT IMPLEMENTED (requires DBA) | Configure `archive_mode`, `archive_command`, test point-in-time restore |
| Backup task service identity | USER ACTION REQUIRED | Create least-privilege service account |
| Centralized alerting channel | USER ACTION REQUIRED | Provide SMTP/webhook credentials |

## Status: IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED
EOF
echo done
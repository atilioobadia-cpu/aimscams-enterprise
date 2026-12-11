# Off-Site Backup and PITR Runbook

**Date:** 2026-12-05

## Implemented locally

- `pg_dump -Fc` custom-format backups.
- SHA-256 manifest per dump.
- `pg_restore --list` read-back verification.
- Isolated restore rehearsal (HEALTHY verdict).
- Retention: newest 7 verified dumps.
- Backup execution history (`BackupExecutionRecord` entity + endpoints + UI).

## Requires production infrastructure

### Off-site backup
1. Provision encrypted object storage (S3/Azure Blob/etc.).
2. Configure `Backup:OffSite:Provider`, `Backup:OffSite:Bucket`, `Backup:OffSite:EncryptionKey`.
3. Implement upload in `BackupService` (currently local only).
4. Test encrypted upload and download.

### WAL archiving / PITR
1. Configure PostgreSQL `archive_mode = on`, `archive_command = '...'`.
2. Configure `wal_level = replica`.
3. Set up WAL archive destination.
4. Test point-in-time recovery to a specific timestamp.
5. Document RPO/RTO (requires management approval).

## Required evidence
- Configuration screenshots.
- Successful encrypted off-site backup.
- WAL continuity verification.
- Successful PITR restoration with timestamps and integrity checks.

**Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED.
EOF
echo done
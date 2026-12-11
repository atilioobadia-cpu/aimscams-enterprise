# Production Backup Identity Guide

**Date:** 2026-12-05

## Required service identity

- Dedicated service account (not interactive developer account).
- Minimum permissions: `pg_dump`, `pg_restore`, SELECT on all application tables.
- Write access to backup directory and off-site storage.
- Read access to DPAPI credential files.

## Secret storage

- DPAPI-protected credential files under `%LOCALAPPDATA%\AIMSCAMS-Enterprise\`.
- No secrets in logs or source code.

## Activation procedure

1. Create service account in Active Directory / local system.
2. Grant minimum required permissions.
3. Store credentials in DPAPI-protected files.
4. Update Task Scheduler principal from interactive to service account.
5. Run backup manually under service account.
6. Verify backup file creation and SHA-256 manifest.
7. Verify restore rehearsal.

## Required evidence
- Approved identity documentation.
- Permission record.
- Successful backup under service account.
- Successful restore rehearsal.

**Status:** USER ACTION REQUIRED.
EOF
echo done
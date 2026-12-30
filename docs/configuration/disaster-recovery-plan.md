# Disaster Recovery Plan (DRP)

Status: Draft. Owner: Operations. Last updated: 2026-12-25.

## Scope

AIMSCAMS Enterprise (PostgreSQL + ASP.NET Core API + React SPA). Covers loss of
database, application host, or entire site.

## Targets

| Metric | Target | Notes |
|--------|--------|-------|
| RTO (Recovery Time Objective) | 4 hours | Restore DB + redeploy API/SPA |
| RPO (Recovery Point Objective) | 15 minutes | Based on WAL archiving + daily backups |
| Backup retention | 30 days daily, 12 weeks weekly, 12 months monthly |

## Backup strategy

1. **Database**: Daily `pg_dump` (custom format) via `BackupSchedulerHostedService` (disabled by default; enable in production). Store in object storage (S3-compatible) with versioning.
2. **WAL archiving**: Enable `archive_mode = on` and `archive_command` to ship WAL to durable storage for point-in-time recovery (PITR).
3. **Application**: Container image / published build artifacts stored in registry; source in git.
4. **Configuration/secrets**: Secret store (not in git). Document rotation procedure.

## Recovery procedures

### Database loss (single node)
1. Provision new PostgreSQL instance.
2. Restore latest daily backup: `pg_restore -d aimscams_enterprise <backup.dump>`.
3. If PITR needed: replay WAL to target time.
4. Run `dotnet run --migrate` to apply any pending migrations.
5. Verify row counts and checksums.
6. Point API connection string at new instance; restart API.

### Application host loss
1. Redeploy API container/image to new host.
2. Restore config/secrets from secret store.
3. Restart; verify `/health` and sign-in.

### Full site loss
1. Provision infra (DB + app host + object storage).
2. Restore DB from offsite backup.
3. Restore config/secrets.
4. Redeploy API + SPA.
5. DNS cutover.
6. Verify end-to-end (sign-in, dashboard, sample transaction).

## Verification

- Monthly: restore latest backup to a staging instance and run smoke tests.
- Quarterly: full DR drill with timed RTO measurement.
- Document results in `docs/configuration/dr-drill-log.md`.

## Open items

- Approve backup host/credentials (A-05).
- Decide on multi-region vs single-region.
- Define on-call rotation and escalation.
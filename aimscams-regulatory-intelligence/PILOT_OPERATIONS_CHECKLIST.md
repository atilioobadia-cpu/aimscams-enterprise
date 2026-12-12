# Pilot Operations Checklist

**Date:** 2026-12-05

## Controlled pilot scope
- Single institution, single branch set.
- Pilot data only (synthetic or consented).
- No multi-institution tenancy.

## Role and permission controls (implemented)
- MFA required for all users.
- Branch scoping on all transactions.
- Maker-checker separation.
- Role-based access control.
- `SkipSignInOtp` disabled outside Development.

## Transaction and financial exposure limits (requires management approval)
- Maximum loan amount per product.
- Maximum savings withdrawal per transaction.
- Maximum daily transaction limits.
- These are configuration values, not code changes.

## Monitoring and alert escalation (implemented — local)
- Health endpoints: `/health/live`, `/health/ready`.
- `GET /api/monitoring/status` — DB connectivity, accrual failures, backup staleness.
- Structured logging with correlation.

## Backup and recovery (implemented — local)
- Daily verified backups via Task Scheduler (02:00).
- SHA-256 manifest per dump.
- Isolated restore rehearsal procedure.
- Retention: newest 7 verified dumps.

## Incident response procedure
1. Stop API service; keep DB online read-only.
2. Restore most recent verified dump into isolated DB.
3. Compare table counts and journal balance.
4. Reconcile postings after last backup using audit trail.
5. Re-enable service only after reconciliation owner signs off.

## Rollback and suspension
- Restore from verified dump.
- Reconcile audit trail.
- Document incident, timeline, root cause.

## Daily reconciliation requirements
- Savings/GL reconciliation.
- Loan/GL reconciliation.
- Bank reconciliation.
- Reconciliation variance = 0 before day close.

## Pilot exit criteria
- P4-03 executed on PostgreSQL (done).
- P4-09 manual accrual E2E test (done).
- Edge TLS enforced.
- Daily backup verified.
- Daily reconciliation signed off.
- Incident contact and rollback owner named.
EOF
echo done
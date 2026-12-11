# Updated Production Deployment Readiness and Decision

**Date:** 2026-12-05
**Phase:** 5
**Prepared by:** Phase 5 implementation
**Supersedes:** `PRODUCTION_DEPLOYMENT_READINESS.md` (Phase 4) for the items closed or advanced below

## 1. Decision

# CONDITIONAL GO - controlled single-institution pilot
# NO-GO - unrestricted general production

Phase 5 converted three application-level blockers into implemented and tested capabilities: manual accrual end-to-end on real PostgreSQL, automated accrual GL posting (fail-closed until Finance approves configuration), and a real operational scheduler with concurrency control. Security headers, HSTS, and a production guard for `SkipSignInOtp` were added. Backup/restore was re-verified at 51 migrations / 62 tables.

Unrestricted production remains blocked by Finance-approved accrual configuration, off-site/encrypted backups with PITR, TCDC templates, VAPT, and distributed rate limiting.

## 2. Verified current state

| Check | Result |
|---|---|
| Backend tests | **303 passing**, 0 failed, 0 skipped (292 baseline + 11 new) |
| Backend build | 0 errors |
| Frontend lint | 255 files, clean |
| Frontend build | success |
| Migrations | **51** (50 + `AddAccrualPostingSettings`) |
| Applied migrations (dev) | 51 |
| Tables (dev) | 62 |
| Backup | Created and verified, exit 0 |
| Restore rehearsal | HEALTHY, 62 tables, 51 migrations, 0 unbalanced journals |
| Real PostgreSQL accrual harness | 9 scenarios, all pass |

## 3. Blocker status after Phase 5

| ID | Phase 4 status | Phase 5 status | Notes |
|---|---|---|---|
| P4-01 | Not ready | Implemented, awaiting Finance config | `AutomatedInterestAccrualService` posts balanced journals; `AccrualPostingSettings` requires Finance-selected ledgers/actor/currency; runs fail closed otherwise |
| P4-02 | Not ready | Implemented, disabled by default | `InterestAccrualSchedulerHostedService` with config validation, timezone, advisory lock, retry, catch-up, run history |
| P4-03 | Not ready | Implemented and tested | Real PostgreSQL harness executed manual + automated accrual, idempotency, concurrency, fail-safe |
| P4-04 | Not ready | Partial | Local backup/restore verified; off-site encrypted copy and PITR still open |
| P4-05 | Not ready | Partial | Task exists; service-identity execution still open |
| P4-06 | Not ready | Partial | Local freshness JSON; centralized alerting open |
| P4-07 | Absent | Blocked - external | No approved penalty/overpayment/restructuring policy |
| P4-08 | Unavailable | Blocked - external | TCDC templates/field dictionary/calendar not obtained |
| P4-09 | Not ready | Implemented and tested | Manual accrual HTTP end-to-end on real PostgreSQL (balanced journal, subledger, audit, idempotency, unauthorized) |
| SEC-01 | Not ready | Partial | HSTS + security headers in-app; edge TLS still required |
| SEC-02 | Not ready | Blocked - external | No VAPT performed |
| SEC-03 | Process-local | Blocked - external | Distributed store decision pending |
| SEC-07 | Bypass exists | Implemented guard | Startup throws if `SkipSignInOtp=true` outside Development |

## 4. What is proven (Phase 5 additions)

- Manual accrual posts a balanced `ACCRUE_INTEREST` journal (InterestReceivable debit, Interest credit), increments `AccruedInterestMinorUnits`, writes an audit event, and reconciles to zero variance on real PostgreSQL.
- Unauthorized accrual (no `transactions.create`) is rejected with no persisted transaction/journal.
- Automated accrual is idempotent by source reference; a re-run produces no duplicate transaction or journal.
- Automated accrual fails closed (BlockedConfiguration) with no subledger/ledger change when configuration is absent, disabled, or invalid.
- Two concurrent automated runs leave exactly one transaction and one journal.
- Scheduler advisory lock serializes per institution and releases on dispose (real PostgreSQL).
- Backup and restore rehearsal pass at the new migration/table counts.

## 5. Remaining blockers for unrestricted production

1. Finance-approved accrual posting configuration per institution (P4-01).
2. `InterestAccrual:Enabled=true` authorized and configured (P4-02).
3. Off-site encrypted backups, WAL archiving, PITR rehearsed, RPO/RTO documented (P4-04).
4. Backup task service identity (P4-05).
5. Centralized monitoring and alerting (P4-06).
6. Approved penalty/overpayment/restructuring policy or formal exclusion (P4-07).
7. Official TCDC templates, field dictionary, filing calendar (P4-08).
8. Edge TLS and independent VAPT (SEC-01, SEC-02).
9. Distributed rate-limiting store decision (SEC-03).

## 6. Pilot conditions (unchanged, plus)

- Accrual remains manual unless Finance approves configuration and the owner authorizes enabling the scheduler.
- Security headers and HSTS are now emitted by the application; edge TLS is still required before credentials leave the host.

## 7. Bottom line

Application-level accrual, scheduling, and security-header gaps are closed and verified. The remaining blockers are business (Finance configuration, regulatory templates, policy), infrastructure (off-site backup, PITR, TLS, monitoring, distributed limiter), and assurance (VAPT). The path from conditional to full production is explicit and tracked in `REGULATORY_DEPENDENCY_STATUS.md`.

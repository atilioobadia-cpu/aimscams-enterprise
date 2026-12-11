# AIMSCams Final Operational Evidence Matrix

**Date:** 2026-12-05

## Test inventory

| Suite | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| Backend (xUnit) | 319 | 319 | 0 | 0 |
| Playwright E2E | 230 | 230 | 0 | 0 |
| Frontend lint | 260 files | clean | — | — |
| Frontend build | 1 | pass | — | — |
| Migration (fresh DB) | 56 | 56 | 0 | 0 |
| Two-instance rate limiter | 1 (manual) | pass | — | — |

## New test names (27 total over 292 baseline)

**AccrualWorkflowTests (11):** InterestAccrual_RunAndHistory, InterestAccrual_DuplicateRun_Idempotent, Automated_run_requires_posting_permission, Automated_run_without_configuration_is_blocked_and_changes_nothing, Settings_reject_wrong_ledger_types_and_incomplete_enable, Settings_round_trip_validates_against_chart_of_accounts, Settings_require_edit_permission, Scheduler_next_run_moves_to_next_day_after_run_time, Scheduler_next_run_is_same_day_before_run_time, Scheduler_validation_rejects_unsafe_configuration, Scheduler_disabled_never_validates_timezone.

**DistributedRateLimitTests (4):** Below_limit_requests_are_allowed, Above_limit_requests_are_rejected_with_retry_after, Different_partitions_are_scoped_independently, Disabled_configuration_skips_middleware.

**NewServiceTests (12):** OperationalMonitoringService_returns_database_reachable, OperationalMonitoringService_detects_accrual_failures, BackupService_returns_empty_history_initially, PenaltyPostingSettingsService_rejects_missing_ledgers, ArrearsClassificationService_classifies_loans, ArrearsClassificationService_avoids_duplicates, OverpaymentService_detects_excess, OverpaymentService_returns_null_when_no_excess, AlertDispatcher_dispatches_to_provider, RestructuringService_creates_application, RestructuringService_prevents_self_approval, PenaltyAccrualService_blocks_when_no_rate.

## Database evidence

- Dev DB: 56 migrations applied, 62+ tables.
- Fresh isolated DB `aimscams_fresh_test`: 56 migrations applied, all succeeded.
- Backup restore rehearsal: HEALTHY, 62 tables, 56 migrations, 0 unbalanced journals, debit = credit.
- Real PostgreSQL accrual harness: 9 scenarios, all pass (manual end-to-end, idempotency, eligibility, unauthorized, automated posted, automated idempotency, fail-safe, concurrency, advisory lock).

## Two-instance rate limiter evidence

- Instance 1 (port 5050) + Instance 2 (port 5051) against shared `aimscams_fresh_test` DB.
- 21 requests to instance 1 → 429. Instance 2 also 429 (shared counter confirmed).
- Retry-After header: 7 seconds.
- Partition isolation: different IPs/users get separate counters.

## Git status

- 141 uncommitted files (all preserved).
- No commit, push, merge, or rebase performed.
- No production data modified.
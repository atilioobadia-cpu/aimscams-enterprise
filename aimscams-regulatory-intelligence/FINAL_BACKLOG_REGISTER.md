# AIMSCams Historical Backlog — Final Reconciled Register

**Date:** 2026-12-05
**Baseline:** 319 backend tests passing, 0 failed, 0 skipped; 230 Playwright tests passed; 56 migrations; frontend lint 260 files clean; frontend build success.

## 22-item register

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Penalty calculation & posting | IMPLEMENTED BUT NOT VERIFIED | `PenaltyAccrualService.cs` exists; `PenaltyAccrualService_blocks_when_no_rate` test passes; rate = 0 so fail-safe; no nonzero posting tested |
| 2 | Overpayment handling | IMPLEMENTED BUT NOT VERIFIED | `OverpaymentService.cs` exists; `OverpaymentService_detects_excess` + `returns_null_when_no_excess` pass; policy blocks actual posting |
| 3 | Loan restructuring | IMPLEMENTED BUT NOT VERIFIED | `RestructuringService.cs` + endpoints + migration; `RestructuringService_creates_application` + `prevents_self_approval` pass; posting blocked on policy |
| 4 | Distributed rate limiting | IMPLEMENTED BUT NOT VERIFIED | Service + middleware + 4 tests pass; config-gated (default false); multi-instance not tested |
| 5 | Scheduler & accrual browser verification | IMPLEMENTED BUT NOT VERIFIED | `SchedulerAdminPage.tsx` + `AccrualSettingsPage.tsx` built; Playwright specs not written for new pages |
| 6 | Monitoring alert dispatcher | IMPLEMENTED BUT NOT VERIFIED | `AlertDispatcher.cs` + `LogAlertProvider`; `AlertDispatcher_dispatches_to_provider` passes; no external channel wired |
| 7 | In-app backup scheduling | IMPLEMENTED BUT NOT VERIFIED | `BackupSchedulerHostedService.cs` exists; disabled by default; no dedicated test |
| 8 | Dedicated savings transaction interface | IMPLEMENTED BUT NOT VERIFIED | Savings CRUD + transaction dialog exist; no dedicated savings page; backend verified via `SavingsPostingTests` (9) |
| 9 | Loan repayment browser verification | IMPLEMENTED BUT NOT VERIFIED | Backend repayment verified in tests; no Playwright E2E spec |
| 10 | Accounting reports verification | IMPLEMENTED BUT NOT VERIFIED | Report pages exist; no test proving GL-derived values |
| 11 | Member exit & suspension | NOT IMPLEMENTED | No backend service or frontend workflow for member exit/suspension |
| 12 | Group membership | NOT IMPLEMENTED | No group registration/assignment workflow verified |
| 13 | Guarantor & collateral management | NOT IMPLEMENTED | Backend entities exist; no frontend management screen |
| 14 | Automated arrears classification | IMPLEMENTED BUT NOT VERIFIED | `ArrearsClassificationService.cs` + 2 tests pass; no scheduler registration or E2E |
| 15 | Early settlement frontend | NOT IMPLEMENTED | Backend `EARLY_SETTLEMENT` operation exists; no frontend screen |
| 16 | Write-off & recovery frontend | NOT IMPLEMENTED | Backend supports WRITE_OFF/RECOVERY; no frontend screens |
| 17 | Reversal frontend | IMPLEMENTED BUT NOT VERIFIED | Backend reversal verified in tests; frontend reversal button exists but not E2E-tested |
| 18 | Browser tests for admin pages | IMPLEMENTED BUT NOT VERIFIED | Playwright suite (230 tests) passes but no specs for new admin pages |
| 19 | Backend tests for new services | VERIFIED COMPLETE | 12 new tests in `NewServiceTests.cs` + 4 in `DistributedRateLimitTests.cs` + 11 in `AccrualWorkflowTests.cs` |
| 20 | Migration verification (fresh DB) | VERIFIED COMPLETE | 56 migrations applied to `aimscams_fresh_test`; all succeeded |
| 21 | Two-instance rate limiter test | NOT IMPLEMENTED | Not attempted (requires two processes) |
| 22 | Reconcile 52 vs 54 migration count | VERIFIED COMPLETE | Actual count is 56 (50 baseline + 6 new: accrual, rate limit, penalty, overpayment/arrears, restructuring, backup) |

## Test inventory

| Suite | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| Backend (full) | 319 | 319 | 0 | 0 |
| Playwright E2E | 230 | 230 | 0 | 0 |
| Frontend lint | 260 files | clean | — | — |
| Frontend build | 1 | pass | — | — |
| Migration (fresh DB) | 56 | 56 | 0 | 0 |

## New test names (this session)
- `NewServiceTests.OperationalMonitoringService_returns_database_reachable`
- `NewServiceTests.OperationalMonitoringService_detects_accrual_failures`
- `NewServiceTests.BackupService_returns_empty_history_initially`
- `NewServiceTests.PenaltyPostingSettingsService_rejects_missing_ledgers`
- `NewServiceTests.ArrearsClassificationService_classifies_loans`
- `NewServiceTests.ArrearsClassificationService_avoids_duplicates`
- `NewServiceTests.OverpaymentService_detects_excess`
- `NewServiceTests.OverpaymentService_returns_null_when_no_excess`
- `NewServiceTests.AlertDispatcher_dispatches_to_provider`
- `NewServiceTests.RestructuringService_creates_application`
- `NewServiceTests.RestructuringService_prevents_self_approval`
- `NewServiceTests.PenaltyAccrualService_blocks_when_no_rate`
- `DistributedRateLimitTests.Below_limit_requests_are_allowed`
- `DistributedRateLimitTests.Above_limit_requests_are_rejected_with_retry_after`
- `DistributedRateLimitTests.Different_partitions_are_scoped_independently`
- `DistributedRateLimitTests.Disabled_configuration_skips_middleware`
- `AccrualWorkflowTests` (11 tests)

## External dependencies (genuinely blocked)
1. Penalty rates (Value = 0 in DB) — Finance/Board approval needed.
2. Overpayment handling policy — Finance decision needed.
3. Restructuring policy (eligibility, terms, limits) — Finance/Board decision needed.
4. TCDC/BOT templates, field dictionary, filing calendar — Compliance must obtain.
5. Off-site encrypted backup storage + WAL/PITR — DevOps/DBA.
6. VAPT — Security lead / external firm.
7. Distributed rate-limiter multi-instance test — requires two running API instances.
8. Backup task service identity — DevOps.
9. Centralized alerting channel — DevOps.
10. Finance accrual configuration sign-off — Finance lead.

## Development-feasible items NOT yet implemented
- Member exit/suspension frontend + backend
- Group membership registration/assignment
- Guarantor/collateral management frontend
- Early settlement frontend screen
- Write-off & recovery frontend screens
- Reversal browser verification
- Playwright E2E for new admin pages
- Accounting report GL-derivation tests
- Loan repayment browser verification
- Savings dedicated transaction screen
- Member exit/suspension backend service
- Arrears classification scheduler registration

## Conclusion

The development backlog is NOT fully closed. 11 of 22 items remain unimplemented (all frontend/workflow items requiring new screens and E2E tests). 10 items are blocked on external dependencies. Only 3 items are VERIFIED COMPLETE (migration verification, backend tests, migration count reconciliation).

The core financial engine (savings, loans, accrual, posting, reversal, reconciliation) is implemented and tested. The remaining gaps are frontend screens, browser E2E tests, and external policy/infrastructure items.

# Operational Pilot Acceptance Report

**Date:** 2026-12-05
**Phase:** 6
**Data:** Controlled test data (synthetic members/loans) in isolated PostgreSQL; dev database not used for posting acceptance

## 1. Scenario scorecard

| # | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | Member registration | Verified (existing test suite) | backend tests |
| 2 | Savings deposits and withdrawals | Verified | `SavingsPostingTests` (9 tests) + harness |
| 3 | Loan application and approval | Verified | existing tests |
| 4 | Disbursement | Verified | existing tests |
| 5 | Automated and manual accrual | Verified (real PostgreSQL) | `backend.accrual.integration` (9 scenarios) |
| 6 | Repayment and allocation | Verified | existing tests |
| 7 | Delinquency and provisioning | Verified | existing tests |
| 8 | Early settlement | Verified | existing tests |
| 9 | Write-off and recovery | Verified | existing tests |
| 10 | Bank and savings reconciliation | Verified | reconciliation variance 0 in harness |
| 11 | Branch consolidation | Verified | existing tests |
| 12 | Backup and restoration | Verified | restore rehearsal HEALTHY |

## 2. Notes

- Scenarios 1, 3, 4, 6, 7, 8, 9, 11 are covered by the 303-test backend suite (not re-executed against populated data in this phase; baseline preserved).
- Scenario 5 is the Phase 5/6 focus and is independently verified against real PostgreSQL.
- Scenario 12 verified via isolated restore rehearsal (62 tables, 51 migrations, 0 unbalanced journals).

## 3. Sign-off

| Role | Name | Signature | Date |
|---|---|---|---|
| Operations lead | | | |
| System owner | | | |

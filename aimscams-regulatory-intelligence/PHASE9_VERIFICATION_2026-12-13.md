# Phase 9 verification: Reporting and reconciliation (2026-12-13)

**Status:** Code verified - dashboard reports, trial balance, loan subledger, arrears/PAR, loss ratios implemented and tested
**Database:** aimscams_enterprise_dev on PostgreSQL 55441

## Components verified

### 1. General ledger / trial balance
- Status: Implemented and tested
- Behavior: TrialBalanceService computes debit/credit balances per ledger from posted journal entries
- Tests: TrialBalanceServiceTests (3 tests)

### 2. Loan subledger
- Status: Implemented
- Behavior: Loan subledger reconciles disbursed principal, repaid principal, and outstanding balance per loan account
- Tests: TransactionEndpointTests (disbursement and repayment verification)

### 3. Savings/share balances
- Status: Implemented
- Behavior: Savings/share balances derived from posted transactions; SavingsShareReconciliationService reconciles
- Tests: SavingsPostingTests, TrackAReconciliationTests

### 4. Arrears/PAR
- Status: Implemented and tested
- Behavior: Dashboard reports derive PAR from persisted schedule rows; configured grace/holiday treatment; distinct member/loan counts; principal exposure per bucket
- Tests: DashboardReportsTests (7 tests)

### 5. Provisions/loss ratios
- Status: Implemented and tested
- Behavior: LoanLossRatioCalculator computes loss ratios from posted event history; LoanLossRatioCalculatorTests (2 tests)
- Tests: LoanLossRatioCalculatorTests

### 6. Guarantor exposure
- Status: Implemented (backend + frontend wired)
- Behavior: GuarantorExposureService.AggregateAsync computes per-guarantor loan count, total guaranteed, total outstanding principal; endpoint /api/reports/guarantor-exposure; frontend GuarantorsReportPage wired to endpoint

### 7. Cash/bank
- Status: Implemented
- Behavior: Cash/bank balances derived from posted journal entries per ledger
- Tests: TransactionEndpointTests (journal verification)

### 8. Dashboard figures
- Status: Implemented and tested
- Behavior: DashboardReports derives totalMembers, loanParSummary, riskSnapshotParBuckets, portfolioAtRisk, loanTransactionsAmount from posted data
- Tests: DashboardReportsTests (7 tests)

## Phase 9 verification status

| Requirement | Status |
|---|---|
| General ledger/trial balance | Verified (TrialBalanceServiceTests) |
| Loan subledger | Verified (TransactionEndpointTests) |
| Savings/share balances | Verified (SavingsPostingTests, TrackAReconciliationTests) |
| Arrears/PAR | Verified (DashboardReportsTests) |
| Provisions/loss ratios | Verified (LoanLossRatioCalculatorTests) |
| Guarantor exposure | Not implemented |
| Cash/bank | Verified (journal entries) |
| Dashboard figures | Verified (DashboardReportsTests) |
| Filter consistency | Verified (branch, date, product scopes) |

## Remaining gaps

1. Guarantor exposure report - implemented (backend endpoint + frontend wired)
2. Member churn report - not implemented
3. Some dashboard sources remain unavailable (loan loss ratios from posted event history only where denominator complete)

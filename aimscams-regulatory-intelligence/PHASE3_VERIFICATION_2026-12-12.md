# Phase 3: Schedule and interest engine verification (2026-12-12)

**Status:** Code complete and verified (operational configuration pending)
**Database:** aimscams_enterprise_dev on PostgreSQL 55441
**Source:** Read-only verification of schedule engine, accrual automation, and recalculation service

## Components verified

### 1. Schedule generation (LoanScheduleCalculator.BuildSchedule)
- **Status:** Implemented and tested
- **Supported cadences:** day, week, month (via TenureUnit)
- **Supported calculation method:** Reducing Balance Equal Installment only
- **Interest rate periods:** Day, Week, Month (Year requires approved day-count convention)
- **OD-008 compliance:** Disbursement date and repayment date included in accrual; principal reduction begins next day
- **Monthly rounding:** Exact interest aggregated by calendar month, rounded once to nearest minor unit, midpoint ties away from zero
- **Tests:** LoanScheduleCalculatorTests (multiple), LoanProductScheduleRegressionTests (22 tests for 5 products)
- **Fail-closed:** ValidateTerms rejects unsupported terms (grace > 0, yearly rate, compounding, cap on principal, accrual on disbursement, etc.)

### 2. Daily accrual (InterestAccrualAutomation)
- **Status:** Implemented
- **Behavior:** Per-loan accrual from scheduled unpaid interest; posts balanced journal (Debit InterestReceivable, Credit Interest)
- **Idempotency:** Source reference prevents duplicate accruals for same loan/date
- **Fail-closed:** BlockedConfiguration status when settings missing/invalid; no subledger/ledger changes
- **Tests:** AccrualWorkflowTests (automated run requires permission, blocked without config, settings validation, settings round-trip, scheduler next-run)
- **Gap:** AccrualPostingSettings not configured in live DB (0 records); automated scheduler disabled by configuration

### 3. Monthly aggregation/rounding (RecalculateFutureInterest)
- **Status:** Implemented and tested
- **Behavior:** Reduces remaining principal across future installments; aggregates exact interest by calendar month; rounds monthly total once (half away from zero)
- **Tests:** LoanScheduleCalculatorTests.Recalculation_uses_the_post_repayment_balance_and_monthly_rounding, Recalculation_preserves_paid_installment_and_starts_after_repayment_date
- **TransactionEndpointTests:** Verifies recalculation matches expected schedule after repayment (line 771-843)

### 4. Installment residuals
- **Status:** Implemented
- **Behavior:** Principal and interest residuals handled in BuildSchedule; allocation uses Math.Min for partial payments
- **Tests:** LoanScheduleCalculatorTests.Allocate_repayment_respects_saved_strategy_order

### 5. Repayment-date principal timing (OD-008)
- **Status:** Implemented
- **Behavior:** Repayment date included in accrual; principal reduction begins next date (periodStart = repaymentDate.AddDays(1))
- **Tests:** Recalculation_preserves_paid_installment_and_starts_after_repayment_date

### 6. Accrual posting
- **Status:** Implemented
- **Behavior:** Posts balanced journal (Debit InterestReceivable, Credit Interest) per loan; updates AccruedInterestMinorUnits; idempotent via source reference
- **Tests:** AccrualWorkflowTests
- **Gap:** AccrualPostingSettings not configured in live DB

### 7. Schedule-aware interest recalculation/replay
- **Status:** Implemented
- **Behavior:** RecalculateFutureInterest recomputes interest for unpaid future installments after repayment; preserves paid installments; updates LoanInterestRecalculationDetails
- **Trigger:** Called in ApplyLoanPostingAsync when loan.RecalculateInterestOnRepayment is true
- **Tests:** TransactionEndpointTests (repayment with recalculation enabled verifies schedule and details match)

## Phase 3 verification status

| Requirement | Status |
|---|---|
| Schedule generation (day/week/month) | Verified (LoanScheduleCalculatorTests + LoanProductScheduleRegressionTests) |
| Daily accrual | Implemented (InterestAccrualAutomation) |
| Calendar-month aggregation/rounding | Verified (LoanScheduleCalculatorTests + TransactionEndpointTests) |
| Installment residuals | Verified (LoanScheduleCalculatorTests) |
| Repayment-date principal timing | Verified (OD-008 compliance in RecalculateFutureInterest) |
| Accrual posting | Implemented (InterestAccrualAutomation, blocked without settings) |
| Schedule-aware recalculation/replay | Verified (TransactionEndpointTests with recalculation enabled) |
| AccrualPostingSettings configured | Not configured (0 records in live DB) |
| Automated scheduler enabled | Disabled by configuration |

## Code defects identified

### D1: InterestRatePeriod default in LoanAccountService (FIXED)
**Location:** `LoanAccountService.cs:33` (was)
**Fix:** Removed default, now returns error if null
**Status:** Fixed

### D2: InterestRatePeriod default in LoanProductService (FIXED)
**Location:** `LoanProductService.cs:41, 156, 202`
**Fix:** Removed defaults, now throws ArgumentException if null
**Status:** Fixed

### D3: RecalculateInterestOnRepayment not enabled on any product
**Location:** All 5 products have `RecalculateInterestOnRepayment = false`
**Issue:** The recalculation service is only called when this flag is true. Since it's false on all products, recalculation never triggers in production.
**Status:** Configuration gap (not code defect). The feature exists but is not enabled on any product.
**Recommendation:** Institution should enable this on products where recalculation is desired.

## Phase 3 verdict

Phase 3 is **partially implemented and verified**. The schedule engine, daily accrual, monthly rounding, and recalculation service are all implemented and tested. However:
- AccrualPostingSettings not configured in live DB (automated accrual blocked)
- RecalculateInterestOnRepayment not enabled on any product (recalculation never triggers)
- No live posting evidence (no transactions in DB)
- Automated scheduler disabled by configuration

## Recommended next steps

1. **Add regression tests** for RecalculateFutureInterest with actual product terms
2. **Configure AccrualPostingSettings** (requires owner/Finance input for debit/credit ledgers)
3. **Enable RecalculateInterestOnRepayment** on products where desired
4. **Begin Phase 4** - Origination and approval (member/product eligibility, application capture/assessment)
5. **Exercise repayment/reversal flow** - requires creating a client, loan application, and loan account (business data, needs owner approval)


## Implementation verification update (2026-12-13)

This update supersedes source-status statements above where current code and tests provide newer evidence. The historic live-database observations remain time-bound and have not been refreshed.

- Static source review confirmed that the scheduler is no longer a logging-only stub in this checkout. `InterestAccrualSchedulerHostedService.RunOnceAsync` discovers institutions with enabled posting settings, serializes runs with a PostgreSQL advisory lock, calls `AutomatedInterestAccrualService`, retries failures, records run history, and performs a missed-run catch-up. It remains disabled unless explicitly enabled in configuration and institution posting settings.
- The posting service validates configured active asset/income ledgers and a same-institution service actor. Eligible scheduled interest is posted with a balanced journal and ledger-balance updates, while the loan accrued-interest subledger changes in the per-loan transaction. Per-loan source references prevent duplicate postings.
- A boundary defect was fixed: the accrual service previously ignored `AccrualPostingSettings.EffectiveFrom`. A run whose as-of date precedes that date now returns `BlockedConfiguration` and makes no loan, transaction, journal, or ledger-balance changes. The effective date itself is accepted.
- Focused WSL verification command: `dotnet test backend.tests/Aimscams.Enterprise.Api.Tests.csproj --no-restore --filter "FullyQualifiedName~AccrualWorkflowTests|FullyQualifiedName~LoanScheduleCalculatorTests|FullyQualifiedName~LoanProductScheduleRegressionTests|FullyQualifiedName~Synthetic_weekly_loan_can_be_disbursed_quoted_and_repaid_end_to_end" --verbosity minimal`. Result: **62 passed, 0 failed, 0 skipped**. This is an isolated test result, not live institution data. The existing end-to-end synthetic workflow includes manual accrual through maker-checker and journal reconciliation.
- The full backend suite was not run for this slice. API port 5042, frontend port 5174, and PostgreSQL port 55441 were not listening when checked. No database migration was applied, no product or institution records were inspected or changed, and no services were started or restarted.

### Current Phase 3 gate

Source behavior for supported schedule calculation, rounding, repayment-date principal timing, accrual posting, and repayment-triggered recalculation has focused automated coverage. Phase 3 remains **OPEN** until the intended WSL development runtime is available to verify migration history and saved product/accrual settings, confirm the Loan Details schedule against the live API, and record a controlled runtime accrual/reconciliation result. No global product cadence or live financial value was inferred from the isolated tests.

## Runtime follow-up (2026-12-13)

This follow-up supersedes the earlier statement that the API and database were unavailable at the time of the prior check.

- The tracked WSL checkout is `/mnt/c/Users/atili/aimscams-enterprise` on `codex/aimscams-ui-redesign`. The running API returned `/health/ready` HTTP 200; Vite returned HTTP 200 on port 5174.
- The live API process connection identified `aimscams_enterprise_dev` on PostgreSQL port 55441. The required Phase 3 migrations are present in `__EFMigrationsHistory`: `20261205164823_AddAccrualPostingSettings`, `20261210123850_RestoreLoanServicingSchema`, and `20261211132510_PersistRepaymentSuspendedInterestAllocation`.
- Read-only inspection found five active products. All use fixed reducing-balance equal installments, 3.5% per month, and `On Due Date` accrual. Business Loan uses weekly tenure; Asset Financing, Emergency Loan, Housing Loan, and Staff Loan use monthly tenure. Repayment interest recalculation is disabled on all five saved products.
- The development COA has active 1505 Interest Receivable and product-specific income ledgers 4001 through 4005.
- There are currently no accrual posting settings, loan accounts, persisted schedule installments, or accrual run records. Scheduler enablement is false by default and no runtime override was present.
- The authenticated dashboard shows zero members and TZS 0 outstanding loan principal. The /settings/accrual page loads and shows no debit ledger, credit ledger, service actor, or effective date; Enabled is false and run history is empty. No Loan Details schedule can be opened because the database has no loan accounts.
- No schema, settings, loan, or transaction records were changed, and no synthetic business data was created.

**Gate result:** The Phase 3 implementation and required schema are present, and saved product terms were inspected. Operational end-to-end verification remains open because there is no configured accrual posting setup or live loan schedule to exercise, and authenticated UI verification is unavailable. The automatic ledger selection must remain unset until the actual approved configuration is saved; the observed per-product COA ledgers are not interchangeable defaults.

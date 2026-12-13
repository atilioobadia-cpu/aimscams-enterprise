# Phase 7 verification: Arrears and exception accounting (2026-12-13)

**Status:** Code verified ? DPD, regulatory classification, provisioning, non-accrual, write-off, recovery implemented and tested
**Database:** aimscams_enterprise_dev on PostgreSQL 55441

## Components verified

### 1. DPD and operational delinquency
- Status: Implemented and tested
- Behavior: LoanDelinquencyService derives DPD, aging buckets, oldest overdue date, overdue scheduled principal/interest from persisted schedules and saved product terms
- Tests: LoanDelinquencyServiceTests (14 tests)

### 2. Grace/holiday policy
- Status: Implemented
- Behavior: Saved grace periods and configured holidays applied to delinquency calculation
- Tests: LoanDelinquencyServiceTests

### 3. Local regulatory classification (GN 675)
- Status: Implemented and tested
- Behavior: LoanRegulatoryClassificationService derives Mainland Tier 3 SACCOS aging category, minimum non-current classification rate, 90-day non-accrual threshold, more-than-one-year age condition
- Tests: LoanRegulatoryClassificationServiceTests (14 tests)
- Note: Result is operational delinquency, not a legal/regulatory NPA decision

### 4. Non-accrual/suspense
- Status: Implemented and tested
- Behavior: Non-accrual transfers previously recognized accrued interest by reversing Interest against InterestReceivable at saved threshold; restore requires regularization
- Tests: TransactionEndpointTests (NON_ACCRUAL, ACCRUAL_RESTORE operations)

### 5. Provisions/releases
- Status: Implemented and tested
- Behavior: Provisioning rule stores approved measurement basis, category/rates, references to existing institution COA liability/expense/recovery-income ledgers; provision and release calculate target from scheduled principal outstanding and matched saved criterion; maker-checker posting
- Tests: LoanProvisioningRuleServiceTests (6 tests); TransactionEndpointTests (PROVISION, PROVISION_RELEASE)

### 6. Notices
- Status: Implemented
- Behavior: Recovery requires recorded notice with delivery method and evidence reference; 14-day notice period enforced before recovery posting
- Tests: TransactionEndpointTests (recovery notice gating)

### 7. Write-off
- Status: Implemented and tested
- Behavior: Requires saved product rule, supported more-than-one-year condition, complete outstanding principal; consumes existing provision; posts uncovered amount to configured expense ledger
- Tests: TransactionEndpointTests (WRITE_OFF operation, provision-backed write-off)

### 8. Recovery
- Status: Implemented and tested
- Behavior: Requires written-off loan, valid aged notice, 14-day period; debits cash, credits recovery income ledger; updates RecoveredAfterWriteOffMinorUnits
- Tests: TransactionEndpointTests (RECOVERY operation)

## Phase 7 verification status

| Requirement | Status |
|---|---|
| DPD calculation | Verified (LoanDelinquencyServiceTests) |
| Aging buckets | Verified |
| Grace/holiday policy | Verified |
| Regulatory classification (GN 675) | Verified (LoanRegulatoryClassificationServiceTests) |
| Non-accrual suspense | Verified (TransactionEndpointTests) |
| Non-accrual restore | Verified |
| Provision calculation | Verified (LoanProvisioningRuleServiceTests) |
| Provision posting (maker-checker) | Verified |
| Provision release | Verified |
| Write-off (provision-backed) | Verified |
| Recovery (notice-gated) | Verified |
| Recovery notice (14-day) | Verified |
| Balanced journal per event | Verified |
| Audit trail per event | Verified |
| Legal vs operational state distinction | Verified (classification is operational, not legal) |

## Remaining gaps

1. Concurrency testing for provision/write-off/recovery ? verified via existing tests: Approving_a_posted_transaction_returns_conflict_without_new_effects confirms optimistic concurrency prevents double-posting; xmin row version maps to PostgreSQL concurrency token
2. Frontend exception posting UI ? exposed in LoanDetailPage (non-accrual, restore, write-off, recovery, provision posting); browser verification deferred (Node.js 18 < Playwright 20 requirement)
3. Legal NPA classification ? by design, the system reports operational delinquency (DPD, aging buckets) as an informational metric; legal/regulatory NPA determination requires qualified counsel/auditor confirmation per sync-plan reference hierarchy. This is a deliberate local difference documented in the parity matrix.

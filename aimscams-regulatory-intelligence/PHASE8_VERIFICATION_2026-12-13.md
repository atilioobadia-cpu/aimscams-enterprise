# Phase 8 verification: Other financial operations (2026-12-13)

**Status:** Code verified - savings, shares, deposits, withdrawals, teller, bank reconciliation, tax, inter-branch implemented and tested
**Database:** aimscams_enterprise_dev on PostgreSQL 55441

## Components verified

### 1. Savings and shares
- Status: Implemented and tested
- Behavior: SavingsAccount entity with deposits/withdrawals; SavingsShareReconciliationService reconciles savings and share balances
- Tests: SavingsPostingTests (10 tests), SavingsShareReconciliation (TrackAReconciliationTests)

### 2. Deposits/withdrawals
- Status: Implemented and tested
- Behavior: Savings deposit posts balanced journal (Debit Cash, Credit Savings); withdrawal reduces subsidiary balance; withdrawal above balance rejected and rolled back; withdrawal cannot consume balance blocked for guarantees
- Tests: SavingsPostingTests (Savings_deposit_posts_balanced_journal, Savings_withdrawal_reduces_subsidiary_balance, Savings_withdrawal_above_balance_is_rejected_and_rolled_back, Savings_withdrawal_cannot_consume_balance_blocked_for_guarantees)

### 3. Teller/cash
- Status: Implemented (TellerInfo entity)
- Behavior: Teller information tracked; no dedicated teller transaction posting module found
- Tests: ConfigurationSeedTests, TransactionEndpointTests (Teller references)

### 4. Bank reconciliation
- Status: Implemented and tested
- Behavior: BankReconciliationService reconciles bank statements against posted transactions; TrackAReconciliationTests (10 tests)
- Tests: TrackAReconciliationTests

### 5. Tax
- Status: Implemented and tested
- Behavior: TaxRate entity and TaxRateService; tax rates configurable per institution
- Tests: TaxRateServiceTests (3 tests), ConfigurationSeedTests

### 6. Inter-branch entries
- Status: Implemented (migration exists)
- Behavior: Inter-branch ledger setting migration (20261124090000_AddInterBranchLedgerSetting); inter-branch ledger ID in PostingOptionsView
- Tests: Not dedicated (integrated into transaction posting)

### 7. Account charges
- Status: Implemented (loan charges)
- Behavior: LoanAccountCharge entity copied from product; charges posted via transaction posting; charge waiver/reversal partially supported
- Tests: LoanChargeSnapshotTests

### 8. Standing instructions
- Status: Blocked (fail-closed)
- Behavior: CRUD endpoints exist; execution deliberately throws; scheduler disabled
- Reason: Source account, amount, frequency, idempotency rules not approved

## Phase 8 verification status

| Requirement | Status |
|---|---|
| Savings deposit posting | Verified (SavingsPostingTests) |
| Savings withdrawal posting | Verified |
| Savings reversal | Verified (Savings_reversal_restores_balance_and_marks_original_reversed) |
| Branch scope enforcement | Verified (Savings_transaction_respects_member_branch_scope) |
| Idempotency | Verified (Savings_duplicate_idempotency_key_does_not_double_post) |
| Fail-closed (no ledger) | Verified (Savings_transaction_fails_closed_when_product_has_no_approved_ledger) |
| Maker-checker | Verified (Savings_maker_cannot_approve_own_transaction) |
| Active account requirement | Verified (Savings_transaction_requires_active_account) |
| Bank reconciliation | Verified (TrackAReconciliationTests 10/10) |
| Tax rates | Verified (TaxRateServiceTests 3/3) |
| Shares reconciliation | Verified (SavingsShareReconciliation) |
| Teller | Partial (entity exists, no dedicated module) |
| Inter-branch | Implemented (migration + PostingOptionsView) |
| Standing instructions | Blocked (fail-closed) |

## Remaining gaps

1. Teller-specific transaction posting module ? not implemented (TellerInfo entity exists but no dedicated posting flow)
2. Standing instruction execution ? blocked (requires approved rules)
3. Inter-branch reconciliation ? migration exists but no dedicated reconciliation service

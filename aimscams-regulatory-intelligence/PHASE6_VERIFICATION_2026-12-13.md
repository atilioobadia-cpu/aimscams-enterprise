# Phase 6 verification: Repayment and servicing (2026-12-13)

**Status:** Code verified - core repayment, reversal, backdate, chronology, and early settlement implemented and tested; prepayment, overpayment refund, and standing instruction execution blocked pending approved rules
**Database:** aimscams_enterprise_dev on PostgreSQL 55441

## Components verified

### 1. Repayment allocation engine
- Status: Implemented and tested
- Behavior: AllocateRepayment uses saved repayment strategy; allocates across due installments; uses Math.Min for partial payments
- Tests: LoanScheduleCalculatorTests.Allocate_repayment_respects_saved_strategy_order; TransactionEndpointTests

### 2. Due/past-due/future behavior
- Status: Implemented
- Behavior: Only due installments (DueDate <= valueDate) are allocated; future installments untouched

### 3. Partial and multi-installment payments
- Status: Implemented
- Behavior: Partial payments allocate what fits; remaining amount carries to next installment if strategy allows

### 4. Early settlement
- Status: Implemented and tested
- Behavior: Covers complete outstanding principal + accrued interest; validates principal, interest, zero charges/penalties

### 5. Reversal
- Status: Implemented and tested
- Behavior: Repayment reversal restores subledger; posts linked reversal journal; requires separate authorized actor; blocked if later event posted
- Tests: Latest_loan_repayment_reversal_restores_the_subledger_and_posts_a_linked_journal; Loan_repayment_reversal_is_rejected_when_a_later_loan_event_is_posted

### 6. Backdate
- Status: Implemented and tested
- Behavior: Backdated repayment creates pending transaction; chronology validation prevents out-of-order posting; stale approval rejected

### 7. Chronological replay
- Status: Implemented
- Behavior: ValidateRepaymentChronologyAsync checks latest posted repayment date; backdated repayments blocked if later event exists

### 8. Fees/penalties
- Status: Partially implemented
- Behavior: Charges and penalties components supported in allocation; COA contract validates ledger types
- Gap: Non-zero charges/penalties on delinquent accounts remain partially supported

### 9. Prepayment
- Status: Not implemented
- Requirement: Approved prepayment rules needed

### 10. Overpayment/refund
- Status: Not implemented (COA event type exists but no posting logic)
- Requirement: Approved overpayment handling rules needed

### 11. Standing instruction execution
- Status: Blocked (fail-closed)
- Reason: Source account, amount, frequency, and idempotency rules not approved

## Phase 6 verification status

| Requirement | Status |
|---|---|
| Allocation vectors match approved rules | Verified |
| UI quote equals posting | Verified (loan-repayment-quote endpoint) |
| Linked journal on success | Verified |
| Loan balance update | Verified |
| Installment balances update | Verified |
| Audit trail | Verified |
| Retry | Verified (duplicate idempotency key rejected) |
| Backdate | Verified |
| Reversal | Verified |
| Prepayment | Not implemented |
| Overpayment/refund | Not implemented |
| Standing instruction execution | Blocked |
| Fees/penalties | Partially supported |

## Remaining gaps

1. Prepayment allocation - requires approved prepayment rules
2. Overpayment refund posting - requires approved overpayment handling rules
3. Standing instruction execution - requires approved source account, amount, frequency, idempotency rules
4. Non-zero charges/penalties on delinquent accounts - partially supported

# Phase 6 verification: Repayment and servicing (refreshed 2026-12-14)

**Status:** Core allocation and posting paths are implemented in source and regression-tested. This is not live financial sign-off: the migration and a real approved loan lifecycle have not been verified in this pass.

## Implemented behavior

- Repayment allocation uses the saved repayment component strategy, processes due installments first, then eligible future installments according to the saved advance-payment strategy and adjustment, and returns any remaining amount as excess.
- Quote and checker approval recompute the same allocation. Approval validates journal components, updates the loan and schedule, and records an overpayment liability for excess in the posting transaction.
- Overpayment refunds use the existing OVERPAYMENT_REFUND maker-checker contract. Credit-to-savings remains unavailable because no approved savings-control refund path is wired.
- Standing instructions persist amount, cadence, interval, next date, source savings account, consent reference, and per-period idempotency/transaction references. Due execution creates a savings-control-funded repayment and submits it for independent approval; it does not auto-approve or use cash.
- Product charges snapshot an approved income-ledger mapping. Disbursement charges post during disbursement; repayment-time charges are scheduled and credit the configured income ledger. Repayment charges must share one ledger because each installment stores an aggregate charge amount.
- Additional disbursements require a matching pending tranche and the product permission. Approval links the tranche, snapshots the prior schedule revision, and adds a schedule for that tranche without rewriting paid allocations.
- Unsupported account-level charge and savings-refund cases remain fail-closed rather than posting without a valid mapping.

## Regression coverage

The full backend Release suite passed: **491 passed, 0 failed** (2026-12-14). Focused coverage includes due/future/excess allocation, standing-instruction safety and cadence, multi-disbursement product validation, and charge-ledger consistency.

## Runtime evidence still required

1. Apply the schema migration to the intended development database and verify its migration-history row.
2. Use existing institution-approved product, tranche, loan, and borrower-owned savings records; do not seed synthetic business data into the live database.
3. Verify maker submission, different checker approval, balanced journal, loan/savings balances, schedule rows, overpayment liability, and refund resolution against the same persisted records.
4. Verify scheduler execution and safe handling of insufficient funds, rejected approvals, retries, and cancellation.
5. Verify account-level ad hoc charges separately from the product-charge path.

## Gate

Source implementation and regression suite are complete. Operational Phase 6 remains open until migration application and authenticated UI/API verification use real approved records.

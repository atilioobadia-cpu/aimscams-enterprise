# Financial Reconciliation Evidence

**Date:** 2026-12-05

## Verified reconciliations

| Reconciliation | Method | Result |
|---|---|---|
| GL journal balance (debit = credit) | Restore rehearsal SQL check | 0 unbalanced journals |
| Savings subsidiary vs GL control | Restore rehearsal SQL check | savings_gl_credit_net = savings_subsidiary_total |
| Loan subledger + GL after accrual | `VerifyAutomatedAccrualPostedAsync` (real PG) | variance = 0 |
| Manual accrual journal | `VerifyManualAccrualAsync` (real PG) | debit = credit = 50,000 |
| Idempotency (no duplicate) | `VerifyAutomatedAccrualIdempotentAsync` | 1 transaction, 1 journal after re-run |
| Concurrency safety | `VerifyAutomatedAccrualConcurrencyAsync` | 1 transaction, 1 journal after 2 concurrent runs |
| Fail-safe (no partial) | `VerifyAutomatedAccrualFailSafeAsync` | 0 transactions, 0 journals, 0 balances, 0 subledger change |

## Minor units

All monetary values stored as integer minor units (long). No floating-point arithmetic in financial calculations.

## Expected vs actual

All reconciliations show zero variance. No discrepancies found in development environment.
EOF
echo done
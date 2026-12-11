# Finance Accrual Acceptance Report

**Date:** 2026-12-05
**Phase:** 6
**Prepared by:** Phase 6 verification
**Status:** Mechanism verified; Finance configuration and sign-off pending

## 1. Purpose

Record Finance acceptance of the accrual posting engine against the approved chart of accounts, without inventing mappings.

## 2. Approved chart of accounts (dev database)

| Code | Name | Group type | Role in accrual |
|---|---|---|---|
| 1505 | Interest Receivable | Asset | Automated accrual debit ledger |
| 4001 | Interest Income on Asset Loan | Income | Automated accrual credit ledger |
| 4002 | Interest Income on Emergency Loan | Income | Product-specific credit ledger |
| 4003 | Interest Income on Housing Loan | Income | Product-specific credit ledger |

Finance selects the debit/credit ledgers per institution via `AccrualPostingSettings`. No ledger numbers were invented; the service rejects any ledger that is not an active Asset (debit) or Income (credit) group member.

## 3. Verification evidence (mechanism)

| Check | Result | Evidence |
|---|---|---|
| Configuration persisted and audited | Pass | `AccrualWorkflowTests.Settings_round_trip_validates_against_chart_of_accounts` |
| Wrong ledger type rejected | Pass | `AccrualWorkflowTests.Settings_reject_wrong_ledger_types_and_incomplete_enable` |
| Incomplete enable (missing actor) rejected | Pass | same |
| Automated run produces balanced journal | Pass | `VerifyAutomatedAccrualPostedAsync` (real PG) |
| Subledger + GL reconcile | Pass | reconciliation variance 0 |
| Idempotency prevents duplicate | Pass | `VerifyAutomatedAccrualIdempotentAsync` |
| Concurrency cannot double-post | Pass | `VerifyAutomatedAccrualConcurrencyAsync` |
| Fail-closed on missing/invalid config | Pass | `VerifyAutomatedAccrualFailSafeAsync` |
| Run history records outcomes | Pass | harness + unit tests |

## 4. Finance-controlled configuration step (pending)

Finance must, in the authorized test environment:
1. Select the institution's accrual debit ledger (Interest Receivable, Asset group).
2. Select the accrual credit ledger (product interest income, Income group).
3. Select the dedicated system actor user.
4. Set currency and enable flag.
5. Save; the service audits `accrual-posting-settings-updated`.

Until this is done, `AutomatedInterestAccrualService.RunAsync` returns `BlockedConfiguration` and changes no subledger or ledger value.

## 5. Manual accrual (Finance-approved path)

Manual `ACCRUE_INTEREST` postings use the same approved ledgers selected per transaction (1505 debit, applicable 400x credit), with maker/checker separation. Verified end-to-end on real PostgreSQL (`VerifyManualAccrualAsync`).

## 6. Sign-off

| Role | Name | Signature | Date |
|---|---|---|---|
| Finance lead | | | |
| System owner | | | |

Status: **Mechanism verified; Finance configuration and sign-off pending.**

# Loan workflow reconciliation and Fineract parity - 2026-12-14

## Decision basis

The implementation uses the institution's previously approved product terms, saved repayment strategy, existing COA and approved operating decisions. No replacement accounts, generic rules, synthetic business records or new business approvals were introduced. Source/test verification is distinguished from live operational verification.

The parity comparison is against the repository's pinned Apache Fineract 1.14.0 loan transaction and accounting references. AIMSCAMS implements its own authorized transaction contract and maps each supported event to the existing approved ledger IDs.

## Implemented event mapping

| Event | Allocation / source | Journal and subledger result | Controls |
|---|---|---|---|
| Disbursement | Approved loan account, selected value date, requested principal, saved management fee and product charge terms | Debit loan principal; credit cash for net proceeds; credit management fee and each product charge to its configured income ledger. Updates disbursed principal, balance, schedule, tranche and transaction together. | Product terms and charge ledgers revalidated at approval; maker-checker, balanced journal, source/idempotency controls. |
| Additional planned tranche | Pending loan disbursement detail and saved product multiple-disbursement flag | Links tranche to the approved financial transaction; snapshots the previous schedule revision; adds the tranche-specific schedule without rewriting paid installment allocations. | Tranche amount must match; approved remainder cannot be exceeded; additional tranche requires the product flag and a pending planned detail. |
| Repayment / prepayment | Due installments first; future installments follow the saved advance-payment strategy and adjustment; amount is in minor units | Debit cash (or savings control for an authorized standing instruction); credit principal, interest/receivable, mapped charges, penalties and overpayment liability as allocated. Loan, schedule, savings and journal changes share the approval transaction. | Quote and approval recompute allocation; independent checker; branch and ledger checks; idempotency and audit. |
| Overpayment | Receipt remaining after due and eligible future schedule balances | Excess is excluded from loan principal/interest and credited to the existing overpayment liability. | OverpaymentService detection is called within approval. Refund remains a separate OVERPAYMENT_REFUND maker-checker transaction. |
| Standing instruction | Saved amount, frequency, interval, next date, borrower-owned savings account, consent reference and per-period idempotency key | Debits the savings product's active control ledger and submits a regular loan repayment transaction for checker approval; no Cash component is used. | Scheduler does not self-approve. Rejected/failed transaction handling and real scheduler execution still need operational proof. |
| Product charge | Saved charge mode, fee type, component, amount/rate and approved income ledger snapshot | Disbursement-time charges post during disbursement; repayment-time charges are included in the schedule and credited to the configured income ledger. | Active income-ledger mapping required. Repayment charges must share one ledger because installments contain one aggregate charge component. |

## Explicitly closed or constrained cases

- Credit-to-savings overpayment resolution remains closed. The current approved refund contract is cash refund; no savings-control refund workflow is wired.
- Repayment-time product charges with different income ledgers are rejected until the schedule stores charge-level allocations.
- Automatic standing-instruction creation at disbursement remains fail-closed; a separately authorized savings account and consent must be configured.
- Account-level ad hoc charges are a separate endpoint/UI path and are not covered by the product charge mapping claims above.
- Multi-tranche rows are tranche-specific schedules appended under a saved revision snapshot. This preserves paid allocations and applies saved terms per tranche, but it is not a single consolidated amortization schedule across all tranches; verify that this matches the institution's approved schedule convention before treating aggregate installment display as Fineract-identical.

## Verification evidence

- Backend Release suite: **491 passed, 0 failed** on 2026-12-14.
- Frontend npm run typecheck: passed after the loan detail/standing instruction UI changes.
- Regression coverage includes schedule allocation and excess, product multiple-disbursement validation, standing instruction safety/cadence, and repayment charge ledger consistency.
- The new migration is present in source but was not applied to the running database in this pass. No API restart or live database change was performed.
- No live loan transaction, standing-instruction execution, journal, or repayment was created for this verification. Operational parity requires applying the migration and using actual institution-approved records.

## Fineract parity interpretation

This is a supported-subset statement: transaction approval remains the authority for posting; schedule-derived allocation and accounting records are checked together; unsupported routes fail closed. Full parity is not claimed for schedule replay across all tranche combinations, ad hoc charge CRUD, savings refunds, backdated transaction replay, or scheduler retry/rejection operations until those paths receive separate operational verification.

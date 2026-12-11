# Reconciliation rules (bounded draft)

**Status:** control requirements are source-backed at a high level. The owner confirms institutional Finance and stakeholder approvals are complete. The approved values and correction authority are not reproduced in this research-package file; retrieve them from the intended runtime configuration rather than asking for approval again. Do not substitute defaults while that configuration is unavailable.

## Reconciliation catalogue

| Reconciliation | Minimum control/assertion | Evidence basis | Unresolved configuration |
|---|---|---|---|
| Journal batch | Total debits equal total credits for each posted journal. Unposted/rejected drafts are excluded from GL balances. | Current `TransactionPostingService` validates balanced lines and writes journals on approval. | Currency handling, rounding boundary and correction/void process must be approved. |
| Ledger balance vs journal lines | For each ledger and period, opening balance plus posted debit/credit net movement equals closing balance. Compare balance table to journal-derived balance and report variance without silently adjusting. | Current reconciliation endpoint returns balance-table and journal-derived totals; GN 675 reg.51 requires accurate books/position determinable; internal audit reconciliation duties in reg.56. | Opening balance migration, sign convention, closing-period treatment, tolerance and authorized adjustment process. |
| Loan subledger vs GL | Sum loan principal subledger balances by institution/branch/product must reconcile to mapped loan receivable GL control account(s). Keep principal separate from interest, fees, penalties, suspended interest and written-off recovery. | GN 675 regs.51 and 56; current loan/journal data model. | Approved COA accounts, product dimensions, classification/suspense/write-off rules, period as-of logic. |
| Savings/deposit subledger vs GL | Aggregate member account liabilities and accrued interest by product/branch must reconcile to control account balances. | GN 675 regs.51 and 56; TCDC core-system accounting guidance. | Current savings balance/snapshot model and approved accounts/interest rules. |
| Share subledger vs GL | Member share capital balances and movement must reconcile to share capital/equity ledgers by product/branch. | Cooperative and SACCOS member capital requirements; GN 675 accounting and records requirements. | Distinguish withdrawable deposits from share capital; dividend/withdrawal treatment and accounts. |
| Cash drawer/teller vs GL | Opening float + posted receipts − posted payments − approved cash adjustments = counted closing cash; differences require reason, maker/checker, and audit record. | GN 675 reg.56 internal audit cash-verification duty; current branch/teller source needs further mapping. | Float limits, over/short policy, cash count timing, materiality and escalation. |
| Bank statement vs cash/bank GL | Match statement transactions to posted book movements; unmatched items remain reconciling items with date, aging, owner and resolution evidence. | GN 675 reg.56 bank-reconciliation duty. | Bank feed/file format, value date, acceptable timing differences, fees/interest booking and stale item policy. |
| Regulatory report vs ledger/subledgers | Each submitted total must tie to source dataset and reporting cut-off; retain snapshot, source query version, preparer/reviewer, and submission evidence. | GN 675 regs.52–53 and 65; GN 675 reg.56. | Current TCDC forms/calendar, accounting basis, approved filters and report definitions. |

## General controls

1. Reconcile only posted/approved financial effects; show drafts and pending approval separately.
2. Preserve the original and corrected values. Resolve differences with an authorized adjustment/reversal transaction, not a direct silent balance edit.
3. Retain period, value date, posting date, institution, branch, currency and source IDs so reviewers can reproduce each total.
4. Segregate preparer and reviewer where required by the institution's approved access policy; record who ran, reviewed and closed the reconciliation.
5. Report unmatched items, age, assigned owner, explanation and resolution status. Keep unresolved items visible across periods.
6. Never treat a zero balance as proof of reconciliation when source data is unavailable.

## Explicitly not yet defined

This package copy does not state the approved numeric tolerance, aging threshold, sign convention exceptions, difference write-off rule, suspense mapping, or close-period correction authority. Read those existing approved values from the institution's configuration and compare them with the code. Preserve mismatches as technical findings. The owner confirms approval already exists; do not request it again or infer replacement values.


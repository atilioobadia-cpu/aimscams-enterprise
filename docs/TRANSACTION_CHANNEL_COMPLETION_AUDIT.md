# Transaction Channel Completion Audit

## 1. Transaction creation endpoints and services

| Endpoint / Service | Channel resolution | Status |
|---|---|---|
| `POST /api/transactions` (CreateAsync) | Validated input channel first; then cash/bank account mapping; then empty | Automatic (account mapping) / workflow-supplied |
| Reversal creation (ApproveAsync) | Inherits original transaction's channel | Automatic |
| Interest accrual automation | `Automated` (TransactionChannelResolver.Automated) | Automatic |
| Standing instruction execution | `Standing Order` (TransactionChannelResolver.StandingOrder) | Automatic |
| Overpayment refund | `Refund` (TransactionChannelResolver.Refund) | Automatic |
| Transaction import / bulk | `Bulk Import` (TransactionChannelResolver.BulkImport) | Automatic |

## 2. Channel resolution mechanism

- Centralized in `TransactionChannelResolver` (`backend/Transactions/TransactionChannelResolver.cs`).
- Constants: Teller, Cash Office, Bank, Mobile Money, Payroll, Standing Order, Automated, Refund, Bulk Import, Self-Service, Internal Transfer.
- `ResolveFromWorkflow(string?)` maps trusted workflow identifiers to channels.
- `Validate(string?)` rejects unknown/spoofed values.
- `ResolveTeller(bool, bool)` resolves Teller only with valid teller + active till session.
- Main API: resolves Teller from `TellerInfos` for the authenticated user; falls back to validated input channel; empty if unknown.

## 3. Automatic vs unresolved

| Workflow | Channel | Resolution |
|---|---|---|
| Teller (authenticated teller) | Teller | Automatic |
| Interest accrual | Automated | Automatic |
| Standing instruction | Standing Order | Automatic |
| Overpayment refund | Refund | Automatic |
| Bulk import | Bulk Import | Automatic |
| Reversal | Inherited | Automatic |
| Cash office | Cash Office | Not yet wired (needs cash office workflow) |
| Bank deposit/transfer | Bank | Not yet wired (needs bank integration/reconciliation) |
| Mobile money | Mobile Money | Not yet wired (needs provider callback) |
| Payroll deduction | Payroll | Not yet wired (needs payroll service) |
| Member self-service | Self-Service | Not yet wired (needs self-service auth) |
| Internal transfer | Internal Transfer | Not yet wired (needs transfer service) |
| Savings deposits/withdrawals | (varies) | Depends on teller/cash/bank context |
| Loan repayments/disbursements | (varies) | Depends on teller/cash/bank context |
| Share contributions | (varies) | Depends on workflow |
| Fees and penalties | (varies) | Depends on workflow |

## 4. Database persistence

- `FinancialTransactions.Channel` column (text, NOT NULL, default `""`).
- Migration applied manually to dev DB (`aimscams_enterprise_dev`).
- Historical transactions remain `Channel = ""` (not backfilled).

## 5. Test results

- No database-backed channel tests yet (pending).
- Build passes (0 errors) for both main repo and windows copy.
- Ledger Statement displays channel when set, omits when empty.

## 6. Remaining gaps

1. Frontend: pass `Channel` in create transaction requests for workflows that know their channel.
2. Cash office, bank, mobile money, payroll, self-service, internal transfer workflows not yet wired.
3. No channel-management configuration module.
4. No database-backed channel tests.
5. Channel-to-financial-account mapping not implemented.

## Acceptance criteria

- Every transaction automatically receives its correct channel from trusted backend context whenever its origin is identifiable. ✓ (partial — automated paths done; manual paths pending)
- No manual channel selection. ✓ (no dropdown added)
- No fabricated historical data. ✓ (empty preserved)
- Ledger Statement displays channel when set. ✓
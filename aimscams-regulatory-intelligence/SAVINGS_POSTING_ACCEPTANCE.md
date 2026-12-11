# Savings Posting Acceptance

**Date:** 2026-12-05
**Scope:** Member savings deposit and withdrawal through the authorized transaction engine, including maker-checker, atomic subsidiary and GL update, duplicate prevention, reversal, branch/account ownership, audit, and subsidiary-to-GL reconciliation.
**Test file:** `backend.tests/SavingsPostingTests.cs` (9 tests, all passing)

---

## 1. Execution evidence

```
dotnet test backend.tests/Aimscams.Enterprise.Api.Tests.csproj --filter "FullyQualifiedName~SavingsPostingTests"

Passed!  - Failed: 0, Passed: 9, Skipped: 0, Total: 9, Duration: 8 s
```

Run in the context of the full suite:

```
Passed!  - Failed: 0, Passed: 292, Skipped: 0, Total: 292, Duration: 3 m 9 s
```

The tests exercise the real ASP.NET Core pipeline (`WebApplicationFactory<Program>`), real authorization policies, real rate-limiter registration, real `TransactionPostingService`, and the real `SavingsShareReconciliationService`. The only substituted component is the EF Core database provider, which uses the in-memory provider as the existing suite does.

---

## 2. Scenario-by-scenario results

| # | Test | What it proves | Result |
|---|---|---|---|
| 1 | `Savings_deposit_posts_balanced_journal_updates_subsidiary_and_reconciles` | A 25,000 deposit creates a posted transaction, a balanced 2-line journal (debit = credit = 25,000), increases the subsidiary balance to 25,000, writes a `transaction-approved` audit event, and reconciles exactly to the GL control ledger (variance 0). | Pass |
| 2 | `Savings_withdrawal_reduces_subsidiary_balance` | A 15,000 withdrawal from a 40,000 balance reduces the subsidiary to 25,000 and posts a balanced journal. | Pass |
| 3 | `Savings_withdrawal_above_balance_is_rejected_and_rolled_back` | A 5,000 withdrawal against 3,000 is rejected at approval with HTTP 409; the balance stays 3,000; no journal is created; the transaction remains `PENDING_APPROVAL`. | Pass |
| 4 | `Savings_reversal_restores_balance_and_marks_original_reversed` | A reversal request is created, approved by a separate checker, restores the subsidiary to zero, marks the original `REVERSED`, produces two balanced journals, and reconciles to zero. | Pass |
| 5 | `Savings_maker_cannot_approve_own_transaction` | The maker's approval attempt returns HTTP 403; balance and journals are unchanged. | Pass |
| 6 | `Savings_transaction_requires_active_account` | A deposit against a closed account is rejected with HTTP 400 at creation. | Pass |
| 7 | `Savings_transaction_respects_member_branch_scope` | A branch-scoped maker cannot post to an account whose client is in another branch; HTTP 400 with a branch-scope message. | Pass |
| 8 | `Savings_duplicate_idempotency_key_does_not_double_post` | Replaying the same idempotency key returns the same transaction id and leaves exactly one transaction. | Pass |
| 9 | `Savings_transaction_fails_closed_when_product_has_no_approved_ledger` | When the product has no approved GL code, approval is rejected with HTTP 409, no balance change occurs, and no invented ledger is used. | Pass |

---

## 3. Behavior contract now enforced

### Validation before any effect
- Account must exist in the acting institution.
- Account's client must exist in the same institution.
- Client must be inside the acting branch scope.
- Member and savings account must be active.
- Amount must be positive.
- Product must exist and carry a non-empty approved `GeneralLedgerCode`.

### Posting
- The subsidiary delta is derived from the product's control-ledger lines as **credits − debits** (credit-normal liability treatment). It is not derived from the sign of the transaction amount.
- The control ledger must appear on the transaction.
- A resulting negative balance is rejected.
- Journal, subsidiary balance, and transaction status change commit atomically.
- Reversal transactions inherit `SavingsAccountId`, so inverted lines reverse the subsidiary.
- `SavingsAccount.BalanceMinorUnits` is protected by `[ConcurrencyCheck]`.

### Reconciliation
`SavingsShareReconciliationService` compares the credit-normal GL movement on the product's control account with the sum of savings subsidiary balances and reports `isReconciled` only when variance is zero.

---

## 4. Limitations and follow-up

| ID | Limitation | Impact | Closure |
|---|---|---|---|
| SAV-01 | Tests use the in-memory EF provider, not PostgreSQL. | SQL translation, constraints, and concurrency behavior are not exercised end-to-end in these 9 tests. | Run the same scenarios against a migrated PostgreSQL test database through the real API; attach non-zero journal and reconciliation output. Owner: QA. |
| SAV-02 | The dev database has no savings accounts or journals, so a live authenticated run was not possible. | No live production-like posting evidence. | Seed a controlled member/account/product in an authorized PostgreSQL test database and repeat scenarios 1–9. Owner: QA. |
| SAV-03 | Withdrawal direction assumes the product's control account is credit-normal (a liability). | A product mapped to an asset-type savings control account would invert. | Add an explicit product control-account normal-balance setting and validate at product save. Owner: Finance + Development. |
| SAV-04 | Product `GeneralLedgerCode` is a single code; no per-transaction override when configured. | Less flexible than the OD-002 per-transaction selection where the product is unconfigured. | Confirm the intended precedence with Finance; document it in the product form. Owner: Finance. |

---

## 5. Verdict

Savings deposit and withdrawal posting is **accepted for the controlled pilot scope**. The engine enforces ownership, branch scope, active status, positive amounts, approved-ledger use, duplicate prevention, maker-checker, atomicity, reversal integrity, audit, and reconciliation, with automated evidence for each. PostgreSQL-backed acceptance and the normal-balance setting are required before scaling to products with non-liability savings control accounts.

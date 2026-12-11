# Loan disbursement report research

## Definition

CGAP defines the value of loans disbursed as the value of loans disbursed
during a period, distinct from the outstanding loan portfolio. Its loan
portfolio review guidance calls for portfolio records to reconcile with the
accounting system.

Sources: [CGAP financial definitions, P1](https://www.cgap.org/sites/default/files/CGAP-Consensus-Guidelines-Definitions-of-Selected-Financial-Terms-Ratios-and-Adjustments-for-Microfinance-Sep-2003.pdf);
[CGAP loan portfolio review guidance](https://www.cgap.org/sites/default/files/researches/documents/CGAP-Technical-Guide-Due-Diligence-Guidelines-for-the-Review-of-Microcredit-Loan-Portfolios-Dec-2009.pdf).

## Repository evidence

- `backend/Transactions/TransactionModels.cs` stores the loan account,
  operation, principal, management fee, value date, currency, posting time
  and reversal links on financial transactions.
- `backend/Transactions/TransactionPostingService.cs` validates disbursement
  against the loan, posts a journal on approval, and updates the loan account.
  Gross principal and the management fee are separate amounts.
- The transaction list takes at most 500 rows. It is not a complete report
  source. Journal-line retrieval is also capped at 1,000 rows.
- Loan-transaction reversal is currently rejected by `ReverseAsync`: a linked
  loan reversal workflow is needed to keep the loan balance and schedule
  synchronized. Earlier suggestions that this workflow already supports loan
  reversals were incorrect.
- The owner confirmed that the 5% management fee is correct. The posting
  service currently hard-codes it for the first disbursement, using the
  approved loan principal and rounding to minor units. The owner has not yet
  specified whether this rate applies to every product and institution.
- `LoanProduct.Charges` already stores charge definitions, and
  `LoanAccountService` copies those definitions to `LoanAccount.Charges`.
  However, the posting service currently rejects loans with positive
  configured charges because their ledger mappings are not implemented. Those
  copied charges must not be treated as working management-fee configuration.
  Future configuration should preserve an approved, auditable loan-specific
  snapshot so product changes do not alter existing loan terms.
- A journal stores both posting date and value date. They are not necessarily
  the same. The report must state which is used and avoid losing historical
  postings when reversal support is introduced.
- The existing transaction query applies institution and branch scope;
  a report must preserve those boundaries and enforce report authorization.

## Implementation boundary

Do not present the capped transaction list as a complete disbursement report.
Build and test a dedicated query with explicit date semantics, permission and
branch scope, complete pagination/export, correct currency and minor-unit
handling, and reconciliation to the posting journal. Validate its behavior
against posted and unposted transactions and future reversal scenarios.

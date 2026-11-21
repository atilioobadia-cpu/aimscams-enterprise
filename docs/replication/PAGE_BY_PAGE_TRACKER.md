# Page-by-page tracker

Generated from `SOURCE_PAGE_INVENTORY.md` and the live Wakandi navigation captured on 2026-11-17.
Update a row only with evidence recorded in `PAGE_INSPECTION_EVIDENCE.md` and
`ACCEPTANCE_TEST_RESULTS.md`.

- **Source inspected**: the live Wakandi page was opened and its controls, fields and network behaviour recorded.
- **AIMSCams audited**: the original AIMSCams source was read for the same behaviour.
- **Enterprise audited**: the current Enterprise implementation was inspected.
- **Live route**: verified from `https://cams.wakandi.co.tz` navigation; `unverified` means the live route is not yet captured.

## Current execution pointer

| Field | Value |
|---|---|
| Phase | Phase 1 - Settings |
| Module | Settings |
| Page | `/settings/branch` (Branches) |
| Last completed step | Phase 0 accepted: routing, session guard, permission gate, API client and UI primitives |
| Outstanding work | Inspect live `/settings/branch`, then entity, migration, grants, API, UI and tests |
| Next page | `/settings/account`, then the remaining Settings routes |
| Blocking issue | None |

## Tracker

| Phase | Module | Source route | Live route | Source inspected | AIMSCams audited | Enterprise audited | Gap analysis | Frontend | Backend | Database | Permissions | Playwright | Backend tests | Acceptance | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Phase 6 | Accounting | /accounting | unverified hub | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-assets | /accounting/assets | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-chart-of-accounts | /accounting/chart-of-accounts | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-entries | /accounting/entries | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-fixed-asset | /accounting/fixed-asset | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-ledger-entries | /accounting/ledger-entries | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports | /accounting/reports | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-Assets | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-CashBook | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-CashFlowStatement | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-ComprehensiveTrialBalance | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-CorporateTaxStatement | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-FinancialPositionReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-GeneralLedgerBook | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-IncomeStatementReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-JournalBook | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-LedgerStatementReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-MonthlyTrialBalance | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-notes-of-account | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-OwnersEquity | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-reconcile-statement | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-reconcile-statement-settings | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-Reconciliation | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 6 | Accounting | /accounting-reports-TrialBalanceReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 4 | Loans | /account-loan | /account/loan | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 4 | Loan applications | /account-loan-application | /account/loan-application | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 4 | Loan applications | /account-loan-application-create | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 4 | Loan applications | /account-loan-application-details | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 4 | Loan applications | /account-loan-application-edit | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 4 | Loans | /account-loan-details | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 4 | Accounts | /accounts | unverified hub | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 3 | Savings | /account-saving | /account/saving | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 9 | Campaigns | /active-campaigns | /active-campaigns | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 12 | Business account | /business-account | /core/wba/business-account | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 9 | Campaigns | /campaigns | /campaigns | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 2 | Clients | /clients | /clients | Yes | Partial | Yes | Done | IN_PROGRESS | IN_PROGRESS | IN_PROGRESS | IN_PROGRESS | PASS | PASS | IN_PROGRESS | 0029694 |
| Phase 12 | Dashboard | /dashboard | /dashboard | Yes | Partial | Yes | Done | IN_PROGRESS | IN_PROGRESS | IN_PROGRESS | IN_PROGRESS | PASS | PASS | IN_PROGRESS | 0029694 |
| Phase 10 | Import | /import | unverified hub | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 10 | Import | /import-account | /import/account | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 10 | Import | /import-account-new | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 10 | Import | /import-member | /import/member | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 10 | Import | /import-member-new | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 10 | Import | /import-transaction | /import/transaction | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 10 | Import | /import-transaction-new | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 8 | Messages | /messages | /messages | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 8 | Messages | /messages-message-logs | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 8 | Messages | /messages-recharge-credits | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 8 | Messages | /messages-segment-list | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 8 | Messages | /messages-segment-list-create | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 8 | Messages | /messages-send-message | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 8 | Messages | /messages-template-list | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 8 | Messages | /messages-users-list | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports | /reports | unverified hub | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Clients | /reports-client | /reports/client | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Clients | /reports-client-ClientListReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Clients | /reports-client-MemberVerificationReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan | /reports/loan | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-AccruedInstallmentsReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-AccruedInterestReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-ActiveLoanReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-AllLoanReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-DeferredInterestReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-ExpectedLoanRepaymentsReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-ExpectedPaymentByDateReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-ExpectedRepaymentReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-FeeStatusReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-GuarantorsReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-IssuedLoansAndArrearsReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-LoanAgingReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-LoanArrearsReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-LoanDisbursementReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-LoanInsuranceReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-LoanOfficerIncomeReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-LoanOutstandingReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-LoanRepaymentReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-LoanRepaymentScheduleReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-PaidOffLoansReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-PendingLoanApplications | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-PortfolioRiskReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-RiskClassificationOfAssets | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-SummarizedPortfolioAtRiskReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-TransactionReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Loans | /reports-loan-WrittenOffLoanReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp | /reports/msp | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP01Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP02Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP03MFIReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP03Type1Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP03Type2Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP04MFIReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP04Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP05MFIReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP05Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP06Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP07Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP08Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP09MFIReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP09Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP10MFIReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP10Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - MSP | /reports-msp-MSP11Report | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 3 | Reports - Savings | /reports-saving | /reports/saving | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 3 | Reports - Savings | /reports-saving-SavingBeyondPolicyLimitsReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 3 | Reports - Savings | /reports-saving-SavingReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 3 | Reports - Savings | /reports-saving-SavingSnapshotReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Statements | /reports-statement | /reports/statement | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Statements | /reports-statement-AccountStatementReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Statements | /reports-statement-MemberStatementReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Transactions | /reports-transaction | /reports/transaction | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Transactions | /reports-transaction-DailyTransactionReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Transactions | /reports-transaction-ExpenseReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Transactions | /reports-transaction-FeesIncomeReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 11 | Reports - Transactions | /reports-transaction-ReversedTransactionReport | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 7 | Requests | /requests | /requests | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings | unverified hub | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-account | /settings/account | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-accounting-settings | /settings/accounting-settings | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-administrator | /settings/administrator | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-administrator-add | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-auto-debit | /settings/auto-debit | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-branch | /settings/branch | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-policies | /settings/policies | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-products | /settings/products | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-role | /settings/role | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-service-provider | /settings/service-provider | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 12 | System logs | /system-logs | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 5 | Transactions | /transaction-all-transaction | /transaction/all-transaction | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 5 | Transactions | /transaction-online-payment-reconciliation | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 5 | Transactions | /transaction-online-transaction | /transaction/online-transaction | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 5 | Transactions | /transactions | unverified hub | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 5 | Transactions | /transaction-teller-transaction | /transaction/teller-transaction | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 5 | Transactions | /transaction-teller-transaction-history | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 5 | Transactions | /transaction-teller-transaction-request | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |


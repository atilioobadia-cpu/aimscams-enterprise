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
| Phase | All registered top-level routes implemented and browser-verified |
| Module | Cross-module |
| Page | 37 canonical top-level routes plus 9 registered child routes |
| Last completed step | Gate run 2026-11-17: 108 Playwright tests, 97 backend tests, real-browser verification with 0 issues (`ACCEPTANCE_TEST_RESULTS.md`) |
| Outstanding work | Acceptance of live transaction, ledger, reporting and import behavior; production migration and messaging configuration |
| Next page | No unimplemented registered route. Remaining work is acceptance, not reachability. |
| Blocking issue | Password-only sign-in and the live password-reset sequence remain unverified without the development password; production changes require explicit approval |

The per-source-page rows below retain their original inspection state. They
record live Wakandi evidence, not Enterprise reachability. Current Enterprise
reachability and acceptance status are recorded in the next section.

## Enterprise route status, 2026-11-17

Verified by `tests/system-routes.spec.ts`, `tests/system-workspaces.spec.ts`,
and `evidence/enterprise-verification/2026-11-17T19-26-06-633Z-route-results.json`.

**Ready** (passed acceptance gate in earlier phases, 14 top-level routes):
`/dashboard`, `/clients`, `/account/loan-application`, `/account/loan`,
`/account/saving`, `/settings/account`, `/settings/accounting-settings`,
`/settings/branch`, `/settings/products`, `/settings/policies`,
`/settings/auto-debit`, `/settings/administrator`, `/settings/role`,
`/settings/service-provider`.

**Interactive** (reachable with labeled synthetic data, not accepted, 23 top-level
routes): `/accounting/chart-of-accounts`, `/accounting/entries`,
`/accounting/ledger-entries`, `/accounting/assets`, `/accounting/fixed-asset`,
`/accounting/reports`, `/requests`, `/messages`, `/campaigns`,
`/active-campaigns`, `/reports/loan`, `/reports/saving`,
`/reports/transaction`, `/reports/client`, `/reports/msp`,
`/reports/statement`, `/import/member`, `/import/account`,
`/import/transaction`, `/core/wba/business-account`, plus
`/transaction/teller-transaction`, `/transaction/online-transaction` and
`/transaction/all-transaction`.

The three transaction routes are `interactive` because their live posting,
approval and ledger rules were not fully inspected. Their workspaces are
read-only and labeled synthetic; no financial calculation was invented.
No route has `planned` status, and no "unavailable" wording is shown.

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
| Phase 1 | Settings | /settings-account | /settings/account | Yes | Yes | Yes | Done | PASS | PASS | PASS | PASS | NOT_STARTED | PASS | PASS | eb8e1fd + this commit |
| Phase 1 | Settings | /settings-accounting-settings | /settings/accounting-settings | Yes | Yes | Yes | Partial (full COA + FY) | PASS | PASS | PASS | PASS | NOT_STARTED | NOT_STARTED | PASS | 661df10 + this commit |
| Phase 1 | Settings | /settings-administrator | /settings/administrator | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-administrator-add | unverified | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-auto-debit | /settings/auto-debit | No | No | No | Pending | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | NOT_STARTED | - |
| Phase 1 | Settings | /settings-branch | /settings/branch | Yes | Yes | Yes | Done | PASS | PASS | PASS | PASS | PASS | PASS | PASS | edbac71 + this commit |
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


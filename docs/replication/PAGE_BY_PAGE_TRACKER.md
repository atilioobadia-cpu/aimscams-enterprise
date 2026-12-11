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
| Last completed step | Independent audit remediation and the database-backed Dashboard report were committed. System-wide three-dot row actions, page-size choices `10, 20, 50, 100, 500`, CSRF enforcement and secret/NuGet CI gates remain in place. Final gates: lint 89 files, build 2150 modules, 120/120 Playwright tests, npm audit 0, locked npm restore 78 packages, backend locked restores, Release backend tests 118/118, four project-scoped whitespace checks, no vulnerable NuGet packages and 0 inline secret findings. Reporting integration passed on a disposable cluster; bootstrap integration remains a remote-CI gate. The isolated migration rehearsal covers 27 migrations. A real disposable-database session verified 8/8 Dashboard metrics and 5/5 charts against direct SQL. Exact runs are in `ACCEPTANCE_TEST_RESULTS.md`. |
| Outstanding work | A-01 through A-06 in `ACCEPTANCE_REGISTER.md`: live reset, transaction/ledger rules, production migration provenance/DBA sign-off, COA sign-off, production messaging and A-06 owner disposition. The audit also requires decisions on branch scope, session lock/reauth, loan-approval state and self-approval rules, charge/product selection, reset audit controls and OTP resend invalidation. Production CSRF/security configuration and human visual review remain open. |
| Next page | No unimplemented registered route. Remaining work is acceptance, not reachability. |
| Blocking issue | NO-GO: external live/production evidence, finance/business approval and human visual review are missing; screenshots were captured and technically checked but not visually reviewed |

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

## Final visual audit, 2026-11-18

Evidence: `evidence/visual-audit-2026-11-18T05-43-31-539Z/`. The audit captured
41 routes at 1440px and 320px: 82 route screenshots plus one dialog screenshot.
All 82 route results had the expected `h1`, an active navigation item, no access
denial, no "unavailable" wording, no document-level horizontal overflow and no
console, page-error, failed-request or HTTP >= 400 issue. The dialog was present
and inside the viewport. Mobile table actions were outside the initial viewport
on 31 routes but were verified reachable inside `overflow-x: auto` table
containers; they were not clipped. Screenshot files were checked for existence,
dimensions and non-flat content; this is not a human-style visual review. See
`FINAL_ACCEPTANCE_REPORT.md` for the route-by-route table and limitations.

## Sidebar footer check, 2026-11-18

The footer text "AIMSCAMS Enterprise" was replaced with the existing MFSL logo
image and committed separately. Browser evidence is
`C:\Users\atili\AppData\Local\Temp\opencode\footer-browser-check.json` plus its
desktop and mobile PNGs. At 1440 x 900 the image is 36 x 36 px with bottom 892;
at 320 x 720 it is 28 x 28 px with bottom 716. Neither viewport had horizontal
overflow, console errors, page errors or failed requests. Accounts expansion,
navigation to `/clients` and the `Clients` h1 all worked. The captured PNGs were
not visually reviewed.

## Source-aligned headers and A-06 correction, 2026-11-18

Captured live Wakandi structures were applied to five Enterprise workspaces:

| Route | Change |
|---|---|
| `/accounting/chart-of-accounts` | `Account Name`, `Code`, `Type`, `O/P Balance (TSh minor units)`, `C/L Balance (TSh minor units)`, `Category`, `Status` |
| `/accounting/entries` | `Date`, `Entry ID`, `Details`, `Entry Type`, `Status`, `Ledger Code`, `Ledger Name`, `Debit (TSh minor units)`, `Credit (TSh minor units)` |
| `/transaction/teller-transaction` | 12 source-aligned columns including debit, credit and balance in `TSh minor units` |
| `/transaction/online-transaction` | 10 source-aligned columns including `TransactionReferenceID`, `External Id`, `Payment Provider` and `Reconciled` |
| `/transaction/all-transaction` | 13 source-aligned columns including `Session Date`, `Member Name`, `Transaction Status` and `Transaction Reference ID` |
| `/import/transaction` | Changed from local/create labeling to explicit synthetic read-only labeling; no import pipeline was added |

Exact header assertions were added to `tests/system-workspaces.spec.ts`, and
`tests/helpers/expectations.ts` now expects `readOnly` for transaction import.
The original closure run passed 110/110 frontend and 97/97 backend tests. The
2026-11-27 current-state correction supersedes the read-only import statement
in the table above: A-06 now has a locally implemented and tested editable
import pipeline. See `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md` and
`ACCEPTANCE_REGISTER.md`. Production acceptance remains `NO-GO`. The
fresh audit run passed 116/116 frontend and 114/114 backend tests. Browser
captures are in `evidence/acceptance-2026-11-18/`; failed attempts are preserved
separately. These are source-structure and DOM checks, not visual review or
financial acceptance.

## System-wide row actions and pagination, 2026-11-18

Multi-action data rows across savings, loan applications, generic workspaces,
accounting settings, branches, products, roles and users now use one accessible
`RowActionsMenu` component. A read-only audit found no remaining direct
multi-action row buttons, no stale Playwright locators and no wrong-row handler
bindings. Applicable lists use the shared `Pagination` component with choices
`10, 20, 50, 100, 500` and a default of 10.

`tests/row-actions-and-pagination.spec.ts` covers menu labels and options,
keyboard navigation, Escape, click-outside, per-row binding, item selection,
all five page sizes and row/count updates. An axe test covers the open menu.
Chromium captures at 1440 x 900 and 320 x 720 are in
`evidence/acceptance-2026-11-18/ui-controls/`; menu bounds, item counts and
computed colors are in `ui-controls-check.json`. These are interaction and DOM
checks, not visual review or workflow approval.

## Independent audit update, 2026-11-18

A source-inventory comparison in the independent audit found 96 of 127 source
routes with no registered Enterprise route or test. Missing or read-only areas
include accounting report hubs and subreports, message and campaign workflows,
import pipelines, KYC document handling, loan schedules, teller sessions and
requests, online payment reconciliation, and real accounting/transaction
posting. The detailed source lane is recorded in the private audit note under
`docs/local/audits/DEEP-AUDIT.md`; the shareable decision is in
`INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md`. This confirms that visually complete
screens must not be treated as functionally complete.

## Dashboard real-data verification, 2026-11-18

The Dashboard no longer contains user-facing synthetic values, filters, notes or
chart data. Overview, Members and Loans render only validated values from
`GET /api/dashboard/reports`. Eight metrics and five charts are computed from
scoped database records; 25 unsupported panels carry explicit reasons and are
not approximated.

A real sign-in challenge was created and consumed in the disposable
`aimscams_manual_audit_20261118` database. The issued session cookie was used to
call the report endpoint, which returned HTTP 200. Independent SQL aggregates
matched all 8/8 metrics and 5/5 charts. Sanitized evidence is
`evidence/acceptance-2026-11-18/dashboard-comparison/REAL_DATABASE_REPORT_VERIFICATION.json`;
the bundle/schema/implementation analysis is in the same directory's
`FINDINGS.md`. The preserved development database was not modified.

This establishes data connectivity only. Dashboard metric definitions, filter
behavior, period semantics, minor-unit presentation, unsupported-panel
disposition and human visual review remain owner-gated.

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
| Phase 1 | Settings | /settings-products | /settings/products | Yes | No | Yes | Partial (source columns aligned; missing API fields show N/A) | PASS | NOT_STARTED | NOT_STARTED | PASS | NOT_STARTED | NOT_STARTED | PASS (owner accepted 2026-11-25) | eac99af |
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


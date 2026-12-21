# Phase 1 shell and navigation route checklist

Status at handoff: **in progress â€” no Phase 1 completion claim**.

For each row, record: observed URL, viewport, visible result, evidence file or
screenshot, and any issue. A checked route without current visual evidence is
not accepted.

## Top-level routes

| Done | Route / navigation item | Expected URL | Evidence / notes |
| --- | --- | --- | --- |
| [x] | Dashboard | `/dashboard` | evidence/phase1/routes/01dashboard.png |
| [x] | Client | `/clients` | evidence/phase1/routes/02clients.png |
| [x] | Accounts | parent and submenu states | verified 2026-12-21 (desktop 1440x900, expanded submenu + collapsed sidebar tested) |
| [x] | Transactions | parent and submenu states | verified 2026-12-21 (desktop 1440x900, expanded submenu + collapsed sidebar tested) |
| [x] | Accounting | parent and submenu states | verified 2026-12-21 (desktop 1440x900, expanded submenu + collapsed sidebar tested) |
| [x] | Requests | `/requests` | evidence/phase1/routes/15requests.png |
| [x] | Messages | `/messages` | evidence/phase1/routes/16messages.png |
| [x] | Campaigns | parent and submenu states | verified 2026-12-21 (desktop 1440x900, expanded submenu + collapsed sidebar tested) |
| [x] | Reports | parent and submenu states | verified 2026-12-21 (desktop 1440x900, expanded submenu + collapsed sidebar tested) |
| [x] | Import | parent and submenu states | verified 2026-12-21 (desktop 1440x900, expanded submenu + collapsed sidebar tested) |
| [x] | Business account | `/core/wba/business-account` | evidence/phase1/routes/28core-wba-business-account.png |
| [x] | Settings | parent and submenu states | verified 2026-12-21 (desktop 1440x900, expanded submenu + collapsed sidebar tested) |

## Nested routes

| Done | Section | Route | Evidence / notes |
| --- | --- | --- | --- |
| [ ] | Accounts | `/account/loan-application` | Applications |
| [ ] | Accounts | `/account/loan` | Loans |
| [ ] | Accounts | `/account/saving` | Savings |
| [ ] | Transactions | `/transaction/teller-transaction` | Teller |
| [ ] | Transactions | `/transaction/online-transaction` | Online |
| [ ] | Transactions | `/transaction/all-transaction` | All |
| [ ] | Accounting | `/accounting/chart-of-accounts` | Chart of accounts |
| [ ] | Accounting | `/accounting/entries` | Entries |
| [ ] | Accounting | `/accounting/ledger-entries` | Ledger entries |
| [ ] | Accounting | `/accounting/assets` | Asset types |
| [ ] | Accounting | `/accounting/fixed-asset` | Fixed asset |
| [ ] | Accounting | `/accounting/reports` | Reports |
| [ ] | Campaigns | `/campaigns` | Run campaign |
| [ ] | Campaigns | `/active-campaigns` | Active campaigns |
| [ ] | Reports | `/reports/loan` | Loan |
| [ ] | Reports | `/reports/saving` | Savings |
| [ ] | Reports | `/reports/transaction` | Transactions |
| [ ] | Reports | `/reports/client` | Client |
| [ ] | Reports | `/reports/msp` | MSP |
| [ ] | Reports | `/reports/statement` | Statement |
| [ ] | Import | `/import/member` | Member |
| [ ] | Import | `/import/account` | Account |
| [ ] | Import | `/import/transaction` | Transaction |
| [ ] | Settings | `/settings/account` | General |
| [ ] | Settings | `/settings/regulatory-profile` | Institution profile |
| [ ] | Settings | `/settings/accounting-settings` | Accounting |
| [ ] | Settings | `/settings/branch` | Branches |
| [ ] | Settings | `/settings/products` | Products |
| [ ] | Settings | `/settings/policies` | Policies |
| [ ] | Settings | `/settings/auto-debit` | Auto debit |
| [ ] | Settings | `/settings/administrator` | Users |
| [ ] | Settings | `/settings/role` | Roles |
| [ ] | Settings | `/settings/service-provider` | Services |

### Discovered report subroutes

The following report links were visibly enumerated from the report index pages;
each still requires its own route verification before Phase 1 can pass:

- Loan: `AccruedInstallments`, `AccruedInterest`, `ActiveLoan`, `AllLoan`,
  `DeferredInterest`, `ExpectedLoanRepayments`, `ExpectedPaymentByDate`,
  `ExpectedRepayment`, `FeeStatus`, `Guarantors`, `IssuedLoansAndArrears`,
  `LoanAging`, `LoanArrears`, `LoanDisbursement`, `LoanInsurance`,
  `LoanOfficerIncome`, `LoanOutstanding`, `LoanRepayment`,
  `LoanRepaymentSchedule`, `MemberChurn`, `PaidOffLoans`,
  `PendingLoanApplications`, `PortfolioRisk`, `RiskClassificationOfAssets`,
  `SummarizedPortfolioAtRisk`, `Transaction`, `WrittenOffLoan`.
- Savings: `SavingBeyondPolicyLimits`, `Saving`, `SavingSnapshot`.
- Transactions: `DailyTransaction`, `Expense`, `FeesIncome`,
  `ReversedTransaction`.
- Client: `ClientList`, `MemberVerification`.

## Shell checks for every route

- [ ] Mafanikio header and blue logo
- [ ] Sidebar background and active navigation state
- [ ] Navigation icons and labels
- [ ] Hover and keyboard-focus transitions
- [ ] No black borders or legacy shadows
- [ ] Parent and nested navigation remain consistent
- [ ] Responsive sidebar collapse, expansion, and usable content area
- [ ] No route-specific shell regression

## Evidence log

| Date / time | Browser / viewport | Routes covered | Result | Evidence |
| --- | --- | --- | --- | --- |
| 2026-12-20 handoff | Visible in-app browser; viewport not recorded | Dashboard shell; Accounts, Transactions, Accounting, Campaigns, Reports, Import, Settings menus | Partial observation only; not a completion gate | Current chat observation; capture dated repository evidence before marking done |
| 2026-12-20 continuation | Visible in-app browser; viewport not recorded | 35 discovered nested report routes | `UNVERIFIED`: 34 rendered in the first complete pass; `/reports/saving/SavingBeyondPolicyLimits` initially remained on `Loading` but rendered successfully on a fresh retry with filters, table headers, and pagination. | Current visible-browser verification; retain route for final interaction and responsive checks |
| 2026-12-20 continuation | Visible in-app browser; viewport not recorded | `/settings/regulatory-profile` | `ISSUE`: shared shell loads, but the page remains an older stacked regulatory-profile implementation and is not synchronized with the modernization standard | Current visible-browser AX evidence; route requires page-specific migration |
| 2026-12-20 fix verification | Visible in-app browser; viewport not recorded | `/settings/regulatory-profile` | `UNVERIFIED`: route-level styling was modernized and visibly reloaded with compact flat sections, 32px controls, and responsive evidence layout; typecheck and build passed. Full interaction/accessibility/security review remains pending. | `src/settings/branches.css`; current visible-browser screenshot |
| 2026-12-20 gate retry | Playwright runner | Focused Phase 1 navigation test | `BLOCKED`: Playwright could not clear `test-results` or create `test-results-phase1` because Windows returned `EPERM`. This is an environment/artifact lock, not an assertion result. | Preserve locked artifacts; rerun after the directory lock is released |
| 2026-12-20 gate rerun | Playwright runner on port 4180; desktop and 320px mobile | Focused Phase 1 navigation test | `PASS`: navigation groups and reachable destinations passed on desktop and mobile after making the mobile toggle viewport-safe and targeting the dedicated toggle in the test. | `Documents\Codex\phase1-test-results-9`; test output passed both projects |



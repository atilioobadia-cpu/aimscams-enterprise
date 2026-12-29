# System Test Plan — End-to-End Audit

Date: 2026-12-29
Environment: Windows dev (API 127.0.0.1:5042, Vite 127.0.0.1:5173, DB aimscams_enterprise_dev)
Tester: Primary agent (visible Chrome)

## Objective
Verify every route, nested route, dialog, wizard, report, dashboard view, state, and interaction across the entire system. No phase or system may be declared PASS until all items have current visible browser evidence.

## Test data
- Use synthetic data only (dev DB).
- Dev login: atilioobadia@gmail.com / TempPass123!
- Money in major units (TSh).

## Phase 1 — Authentication & Shell
1. Login with valid credentials → dashboard loads.
2. Login with invalid credentials → error shown, no crash.
3. Logout → returns to login.
4. Forgot password flow.
5. Session expiry → redirect to login.
6. Navigation sidebar expand/collapse, all menu items reachable.
7. Responsive: 1366x768, 1024x768, 390x844.

## Phase 2 — Client Management
Routes: /clients, /account/groups, /account/member-exit
1. Create individual client (all wizard steps) → saved, appears in list.
2. Create group client.
3. Edit client → changes persist.
4. KYC verification flow (upload docs, approve/reject).
5. Member exit workflow.
6. Group membership management.
7. Search, filter, pagination, column visibility.
8. Client detail popup (row click) opens over dimmed backdrop.
9. Row actions (ellipsis) work.

## Phase 3 — Savings
Routes: /account/saving, /account/saving/transactions
1. Create savings account (new product, new account).
2. Deposit via teller → balance updated, journal posted.
3. Withdrawal via teller → balance updated.
4. Savings transactions list filters and pagination.
5. Interest accrual (if enabled).
6. Statements and reports.

## Phase 4 — Loans
Routes: /account/loan-application, /account/loan, /account/loan/:id, /account/loan/edit/:id, /account/loan-application/edit/:id
1. Create loan application (all steps) → saved.
2. Credit committee approval flow.
3. Disburse loan (maker-checker) → loan status ACTIVE, schedule generated.
4. Repayment (regular, early settlement).
5. Write-off and recovery.
6. Restructuring.
7. Guarantors and collateral.
8. Arrears classification.
9. Overpayments.
10. Loan details tabs: Summary, Transactions, Schedule, Repayments, Charges, Guarantors, Documents, History.

## Phase 5 — Transactions
Routes: /transaction/teller-transaction, /transaction/online-transaction, /transaction/all-transaction
1. Teller: shares/savings deposit & withdrawal, loan repayment, disburse loan, fee/penalty, error correction.
2. Online transaction flow.
3. All transactions list: search, filter, pagination, export.
4. Transaction detail and reversal (maker-checker).
5. Requests (pending approvals) approve/reject.

## Phase 6 — Accounting
Routes: /accounting/chart-of-accounts, /accounting/entries, /accounting/ledger-entries, /accounting/assets, /accounting/fixed-asset, /accounting/reports, /account/arrears
1. Chart of accounts CRUD.
2. Manual journal entry create/post.
3. Ledger entries view.
4. Asset types and fixed asset register.
5. Accrual settings, penalty settings, scheduler, monitoring, backup history.
6. All accounting reports load and show correct data (see Report list below).
7. Inter-branch reconciliation.
8. Teller reconciliation.

## Phase 7 — Reports
Routes: /reports/loan, /reports/saving, /reports/transaction, /reports/client, /reports/msp, /reports/statement
1. Each report page loads without errors.
2. Filters (date range, branch, product, etc.) work.
3. Export (PDF/Excel) works.
4. No dash-only rows; totals reconcile with transactions.
5. All sub-reports listed in routes.ts (Loan 30+, Savings 3, Transaction 4, Client 2, Statement 2, MSP 18).

## Phase 8 — Settings
Routes: /settings/account, /settings/regulatory-profile, /settings/accounting-settings, /settings/branch, /settings/products, /settings/policies, /settings/auto-debit, /settings/administrator, /settings/role, /settings/service-provider
1. Organisation settings save.
2. Branch CRUD.
3. Product CRUD (loan & savings).
4. Policy CRUD.
5. Auto-debit rules.
6. User management (create, edit, deactivate, teller setup).
7. Role management (create, edit permissions).
8. Service provider settings.

## Phase 9 — Imports & Campaigns & Messages & Requests
Routes: /import/member, /import/account, /import/transaction, /campaigns, /active-campaigns, /messages, /requests
1. Import templates download.
2. Member/account/transaction import (valid file).
3. Campaign create, run, active campaigns.
4. Messages view.
5. Requests view and actions.

## Phase 10 — Business Account & Dashboard
Routes: /core/wba/business-account, /dashboard
1. Business account operations.
2. Dashboard tabs: Overview, Members, Loans.
3. Dashboard metrics match seeded data.
4. Charts render (or show proper empty state).

## Phase 11 — Accessibility & Responsive
- Keyboard navigation on all forms and tables.
- Focus indicators visible.
- Reduced motion respected.
- Mobile viewport (390x844) for all pages.
- No banned UI text (Workspace, Report data, records, raw errors, etc.).

## Execution rule
For each route, record PASS/ISSUE/BLOCKED/UNVERIFIED with screenshot evidence in docs/ui-modernization/. No item may be skipped.
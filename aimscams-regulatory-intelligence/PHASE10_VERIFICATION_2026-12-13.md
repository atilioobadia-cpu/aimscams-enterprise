# Phase 10 verification: UI and end-to-end sign-off (2026-12-13)

**Status:** Browser-verified for the new reporting routes and authenticated shell; full data-driven loan lifecycle walk remains limited by an empty dev database (0 clients, 0 loan products, 0 loan accounts, 0 transactions).
**Services:** API http://127.0.0.1:5042 (Healthy), Frontend http://127.0.0.1:5174 (Vite, restarted to pick up `/mnt/c` route changes), PostgreSQL 127.0.0.1:55441 (Running).

## Route-registry finding (fixed)

- `src/App.tsx` page entries alone do not make a route reachable. `ShellRoute` resolves through `src/routing/routes.ts` (`matchRoute` + `appRoutes`) and only renders when `pages[route.path]` exists. A path added only to `App.tsx` produces "Page not found".
- Fixed by registering: `/reports/loan/MemberChurn` (Reports, phase 11, interactive, `reports.view`) and `/accounting/reports/InterBranchReconciliation` (Accounting, phase 11, interactive, `reports.view`). `/reports/loan/Guarantors` was already registered.
- Inter-branch reconciliation was moved to the accounting-reports convention (`/accounting/reports/InterBranchReconciliation`) instead of the invented `/reports/accounting/...` path.
- Operational note: Vite on WSL does not reliably watch `/mnt/c` file changes. After editing source under `/mnt/c/Users/atili/aimscams-enterprise`, restart the dev server before browser verification.

## Browser verification (Chrome DevTools, authenticated as atilioobadia@gmail.com)

| Page / check | Result | Evidence |
|---|---|---|
| `/clients` authenticated shell | Pass | Sidebar, branch selector, filters, 14-column table, pagination 0-0 of 0, no dead controls |
| `/reports/loan/MemberChurn` | Pass | Renders heading, start/end date pickers, Submit and Clear filters; live summary from `/api/reports/member-churn` shows 0/0/0/0, "No period applied", "New member count equals total members"; no error state |
| `/accounting/reports/InterBranchReconciliation` | Pass | Renders totals from `/api/accounting/inter-branch-reconciliation` (0 transactions, 0 branches, 0 amount), server basis note, empty-state table message, Download disabled when empty, Refresh enabled |
| `/reports/loan/Guarantors` | Pass | Renders 5 mapped columns (Guarantor name, Guarantor client ID, Loans guaranteed, Total guaranteed (TZS minor units), Outstanding principal (TZS minor units)); live empty result 0-0 of 0; no dead filter controls |
| `/reports/loan` hub | Pass | "Member Churn Report" link present |
| `/accounting/reports` hub | Pass (source) | Inter-Branch Reconciliation card added; card route matches registered path. Reconfirm after final Vite restart if browser cache is stale. |
| Console (Chrome DevTools) | Pass | Only Vite connect/debug lines and React DevTools info; no errors |

## Report fixes applied

- `MemberChurnReportPage`: replaced broken `ReportPage` array assumption with a summary page that consumes the object payload (`totalMembers`, `activeMembers`, `exitedMembers`, `newMembersInPeriod`, `periodFrom`, `periodTo`) and wires `from`/`to` query params.
- `InterBranchReconciliationPage`: replaced broken array assumption with a summary + paged table over `view.items`, showing server totals and `basisNote`.
- `GuarantorsReportPage`: reduced to the five real DTO fields and added `columnFields` mapping; removed unmapped dead filters.
- `ReportPage`: minor-unit money fields (`*MinorUnits`) are formatted with grouping for display; CSV export keeps raw values.
- `TellerReconciliationPage` + route + hub card added for the existing `/api/accounting/teller-reconciliation` endpoint (no frontend consumer existed before).

## Modules to verify (end-to-end)

### 1. Setup -> Member
- Branch management, membership policies, loan products
- Client registration, KYC approval
- Savings/share accounts

### 2. Member -> Application
- Loan application creation with eligibility validation
- Product term matching (amount, tenure, rate, method, grace)
- Guarantor and collateral capture
- Document upload

### 3. Application -> Approval
- 4-stage maker-checker approval (KYC, Guarantor, Eligibility, Sanctions)
- Self-approval guard (approver != loan officer)
- Rejection and withdrawal (with guards)
- Audit trail and stage history

### 4. Approval -> Account
- Conversion to loan account (idempotent)
- Product term snapshot
- Schedule generation (day/week/month cadences)

### 5. Account -> Disbursement
- Single disbursement with management fee
- Maker-checker approval
- Atomic posting (journal, subledger, balance, schedule, status)
- Rollback on failure

### 6. Schedule -> Repayment
- Repayment quote (matches allocation)
- Repayment posting (allocation, journal, balance, schedule)
- Backdate handling
- Reversal (subledger restored, linked journal)
- Early settlement

### 7. Exception/closure
- Delinquency (DPD, aging buckets)
- Non-accrual suspense and restore
- Provision posting and release
- Write-off (provision-backed)
- Recovery (notice-gated, 14-day period)

### 8. Reconciliation/report
- Trial balance
- Dashboard reports (PAR, transactions, members)
- Loan arrears report
- Guarantor exposure report
- Member churn report
- Inter-branch reconciliation report
- Teller reconciliation report

## Automated verification

| Check | Status |
|---|---|
| Backend build (0 errors) | Verified |
| TypeScript typecheck (0 errors) | Verified after loan detail UI changes |
| Full backend test suite | 491 passed, 0 failed (Release, 2026-12-14) |
| API health check | Healthy (200) |
| Frontend serving | Running (200) |

## Data / environment limits

- Dev DB has 0 clients, 0 loans, 0 loan products, and 0 transactions; a real data-driven lifecycle walk (create client -> apply -> approve -> disburse -> repay -> close) cannot be completed without seeding test data.
- Playwright requires Node.js 20+ (environment has 18.19.1); browser verification used Chrome DevTools MCP instead.
- Vite must be restarted after source edits on `/mnt/c` because file watching is unreliable across the WSL boundary.

## Loan workflow implementation update (2026-12-14)

Previously approved institutional decisions are treated as implementation requirements, not as pending approvals:
- Prepayment allocates due then eligible future installments using the saved strategy and adjustment; any residual amount is tracked as overpayment liability.
- Overpayment refunds use the OVERPAYMENT_REFUND maker-checker contract. Credit-to-savings remains explicitly closed.
- Standing instructions debit the borrower's savings control ledger and submit for independent checker approval, with per-period idempotency.
- Planned multi-tranche disbursements link a pending tranche, snapshot the previous schedule, and add tranche-specific schedule rows without rewriting paid allocations.
- Product charges carry an approved income-ledger mapping and post at the configured disbursement or repayment stage.

See PHASE6_VERIFICATION_2026-12-13.md and ../docs/LOAN_WORKFLOW_RECONCILIATION_PARITY_2026-12-14.md. These are source/test findings, not claims of live posting verification.

## Remaining implementation / verification gaps

1. Apply the schema migration to the intended local development environment and verify its migration-history row.
2. Verify authenticated disbursement, repayment, standing-instruction, additional tranche and overpayment-refund flows using existing approved records.
3. Verify account-level ad hoc charges separately; product charge mapping does not establish that separate endpoint's behavior.
4. Capture browser evidence for loan transaction forms and detail views after migration is loaded and the authenticated UI is open.
5. Verify scheduler failure/retry behavior and historical/backdated transaction replay.

The report-page browser checks above remain historical evidence and do not prove these loan workflows.

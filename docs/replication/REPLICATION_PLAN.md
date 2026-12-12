# AIMSCAMS Enterprise replication plan

Status: active
Owner: engineering
Source of truth for behaviour: `C:\Users\atili\aimscams-source` (read-only reference)

## 1. Where we are

Verified working:

- Staff sign-in, OTP, password reset, session lock, escalating lockout.
- PostgreSQL enterprise database, migrations, readiness check.
- Dashboard member totals from the database.
- Clients list from the database, grant-checked and institution-scoped.
- Loan entity, service and read/create endpoints (not yet exposed in the UI).
- Shell navigation without full page reloads.

Not working yet:

- Every other navigation destination.
- Dashboard loans, savings, shares and portfolio metrics.
- Any write workflow (create client, apply for loan, take a transaction).

## 2. What the source system gives us

| Source | Contents | Use |
|---|---|---|
| `apps/web/src/app/(app)` | ~130 working pages | Page inventory, layout, fields, workflows, copy |
| `apps/web/src/lib/nav.ts` | The real navigation tree | Navigation parity |
| `apps/api/src/settings` | Clients, savings accounts, loan applications, loans, products, policies, branches, roles, services | Domain contracts and validation |
| `apps/api/src/transactions` | Teller types, till sessions, transaction lifecycle, calculations | Money movement rules |
| `apps/api/src/accounting` | Chart of accounts, entries, posting, reversal, ledger, reports | Accounting rules |
| `packages/db/prisma/schema.prisma` | 50+ models with field types and constraints | Database design |
| `*.spec.ts` next to the logic files | Executable rules | Port as .NET tests |
| `apps/worker` | Outbox processing | Background job design |

Consequence: no financial rule has to be invented. Each rule is ported from a named
source file and covered by a test that mirrors the source test.

## 3. Target architecture in Enterprise

- Frontend: React 19 SPA. Real client-side routing (React Router) so the shell never
  remounts. One page component per source route.
- Backend: .NET minimal APIs grouped per module. Each module owns its entities,
  services, endpoints, validation and tests.
- Database: PostgreSQL via EF Core. Migrations only, no manual schema drift.
- Money: integer minor units end to end (`long` in .NET, string in JSON, `BigInt`
  on the server). No floats anywhere.
- Authorization: `RoleAccessGrants` permission strings, one per capability
  (`clients.create`, `loans.approve`, `accounting.post`, ...). Navigation items
  hide when the grant is missing; APIs reject independent of the UI.
- Audit: every state change writes an `AuditEvent` with actor, action, outcome and
  target.
- Dates: UTC in storage, institution timezone for display.

## 4. Definition of done for every slice

A slice is not complete until all of these are true:

1. EF entity plus migration applied to the enterprise dev database.
2. Service with validation ported from the corresponding source logic file.
3. Endpoints with permission checks and institution scoping.
4. UI page reachable from the real navigation, reading and writing the API.
5. Loading, empty, error and forbidden states.
6. Audit event on each state change.
7. Backend tests covering the ported rules and authorization.
8. Playwright test covering the page against stubbed API responses.
9. `npm run build`, `npm run lint`, backend test suite green.
10. `docs/replication/MASTER_PROGRESS.md` and `SOURCE_PAGE_INVENTORY.md` updated.
11. Committed and pushed.

No placeholder page counts as done. A page showing "Unavailable" is either removed
from the navigation or still marked `NOT_STARTED`.

## 5. Phase order

Order is dependency-driven, not alphabetical. Products and policies must exist before
savings or loans can be created. Transactions must exist before accounting can post.
Reports come last because they read everything else.

### Phase 0 - Application foundation

Routes and shell that scale to 130 pages.

- Add React Router with a route table mirroring `nav.ts`.
- Authenticated route guard: no session, no page. Redirect to sign-in.
- Shared API client: credentials, error envelope, 401 and 403 handling.
- Shared UI primitives: page header, data table with sort and pagination, filter bar,
  modal, toast, empty/error/forbidden states, currency and date formatting.
- Permission-aware navigation.
- Convert dashboard and clients pages onto the router without behaviour change.

Exit: navigation across implemented routes never reloads; all routes require a session.

### Phase 1 - Settings and master data

Everything else depends on this.

- Organisation and branches (create, view, update).
- Users, roles, role permissions.
- Service providers.
- Loan products, interest rates, fee and penalty rules, provisioning rules.
- Savings products.
- Credit product policies, membership policies, holidays, auto-debit rules.
- General and accounting settings.

Exit: an administrator can configure a branch, a savings product, a loan product and a
credit policy entirely through the UI, with audit records.

### Phase 2 - Clients (complete the module)

- Client detail, create, edit, activate/deactivate.
- Client groups: list, create, detail.
- KYC documents: upload, list, download.
- Search, filters, sorting, pagination, column preferences.
- Duplicate and national-ID checks.

Exit: full client lifecycle through the UI, backed by the database.

### Phase 3 - Savings accounts

- Savings account list, open, view, update status.
- Product-driven interest and limits from Phase 1.
- Teller movements deferred to Phase 5.

Exit: savings accounts can be opened and inspected.

### Phase 4 - Loan applications and loans

- Application list, create wizard, detail, edit, status transitions.
- Document upload with limits from `loan-applications.logic.ts`.
- Approval and rejection with reasons.
- Loan creation, repayment schedule generation for all three interest methods,
  disbursement, loan detail and schedule view.
- Economic sector selection on applications.

Exit: application to disbursed loan works end to end, schedules match source tests.

### Phase 5 - Transactions and teller

- Teller transaction entry for every type in `transactions.catalog.ts`.
- Till sessions: open, balance, transfer.
- Transaction history and requests.
- All transactions, online transactions, online reconciliation.
- Transaction approval, cancellation and reversal.
- Dual-write to accounting outbox, processed by a background worker.

Exit: a repayment and a withdrawal both move money and produce accounting entries.

### Phase 6 - Accounting

- Chart of accounts, asset types, fixed assets.
- Journal entries: draft, post, reverse.
- Ledger entries and ledger statements.
- Accounting periods and posting policies.
- Accounting report hub and its 17 reports.

Exit: trial balance balances after Phase 5 movements.

### Phase 7 - Requests

- Request inbox with filters, approve, reject, cancel, status history.

### Phase 8 - Messages

- Templates, send message, message logs, segments, segment creation, users list,
  credit recharge.

Exit: a message is composed, sent through the configured provider, and logged.

### Phase 9 - Campaigns

- Run campaign, active campaigns, audience selection, results.

### Phase 10 - Imports

- Member, account and transaction imports: upload, validate, preview, commit, history.

Exit: a CSV import creates real records with a per-row error report.

### Phase 11 - Reports

Largest surface, built on completed modules.

- Loan reports: 24.
- Savings reports: 3.
- Transaction reports: 4.
- Client reports: 2.
- MSP regulatory returns: 15.
- Statements: 2.

Exit: every report renders from real data, exports, and has a permission.

### Phase 12 - Dashboard, business account, system logs

- Real loan, savings, shares and portfolio metrics now that definitions exist in source.
- Charts and filters.
- Business account and system logs.

Exit: no "Reporting is not connected" notice remains.

## 6. Effort shape

Relative sizing, not calendar promises:

| Phase | Size | Why |
|---|---|---|
| 0 Foundation | M | Blocks everything |
| 1 Settings | L | ~9 product and policy entities, many forms |
| 2 Clients | M | Model exists, mostly UI and documents |
| 3 Savings | S | Small once products exist |
| 4 Loans | XL | Schedule engine and approval workflow |
| 5 Transactions | L | Many teller types and lifecycle rules |
| 6 Accounting | XL | Double-entry, posting policies, 17 reports |
| 7 Requests | S | |
| 8 Messages | M | Provider integration and logs |
| 9 Campaigns | S | |
| 10 Imports | M | Validation and batch commit |
| 11 Reports | XL | 61 pages, most read from Phase 1-6 data |
| 12 Dashboard | M | |

## 7. Owner inputs needed

These block specific slices and are not derivable from source:

- MSP regulatory code lists and return layouts if the regulator's published taxonomy
  differs from the synthetic seed in `loan-applications.logic.ts`.
- Production SMS provider credentials and sender ID.
- Production SMTP host and credentials (development sender is confirmed).
- Confirmation of institution policy defaults if they differ from source seeds.
- Authorization for any production deployment or data cutover.

## 8. Tracking rules

- `SOURCE_PAGE_INVENTORY.md` is the per-page truth: `NOT_STARTED`, `IN_PROGRESS`,
  `DONE`.
- `MASTER_PROGRESS.md` records the current phase and last verified milestone.
- `ISSUE_REGISTER.md` records blockers and decisions.
- A phase is announced complete only with test evidence in the commit message or the
  progress file.

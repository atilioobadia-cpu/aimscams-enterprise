# Execution master plan

Status: active
Created: 2026-11-17
Reference system: live Wakandi at `https://cams.wakandi.co.tz` (authenticated Chrome session)
Code reference: `C:\Users\atili\aimscams-source` (read-only)
Target: AIMSCams Enterprise at `C:\Users\atili\aimscams-enterprise`

## 1. Purpose

Replicate the Wakandi system page by page into AIMSCams Enterprise, with each page
inspected, implemented end to end, tested and accepted before the next page starts.

The plan is dependency-driven. It follows the page sequence in section 7, but a page
whose dependency is incomplete stays blocked rather than being faked.

## 2. Ground rules

1. No page is implemented from assumptions. The live page is opened and its controls,
   fields, states and network behaviour are recorded in `PAGE_INSPECTION_EVIDENCE.md`.
2. No placeholder, mock array or hardcoded metric counts as implementation.
3. No financial rule is invented. Rules come from the source code and its tests, or
   the page stays blocked under `BLOCKERS_AND_DECISIONS.md`.
4. The live system is inspected read-only. No disbursement, repayment, transfer,
   reversal, message send or destructive change on live data.
5. No token, cookie, password or customer data is copied into the repository or chat.
6. Existing Enterprise work, migrations, tests and history are preserved. No
   force-push and no destructive Git operation.
7. A page is `VERIFIED` only when every gate in section 6 has evidence.

## 3. Environment facts

| Item | Value |
|---|---|
| Enterprise frontend | `http://localhost:5173` (Vite, proxies `/api` to `5042`) |
| Enterprise backend | `http://localhost:5042` (.NET minimal APIs) |
| Enterprise database | PostgreSQL on `127.0.0.1:55440`, `aimscams_enterprise_dev` |
| Migration role | `enterprise_dev_owner` |
| Runtime role | `enterprise_dev_app` |
| Live reference | `https://cams.wakandi.co.tz`, branch `Main Branch`, user `FRANKO SANGA EKSAUDI` |
| Source repository | `C:\Users\atili\aimscams-source`, Next.js web + NestJS api + Prisma db |

## 4. Tooling per step

| Step | Tools |
|---|---|
| Inspect live page | Chrome DevTools MCP (`list_pages`, `navigate_page`, `take_snapshot`, `evaluate_script`, `take_screenshot`, network requests) |
| Inspect source code | `read`, `grep`, `glob`, git |
| Inspect Enterprise | `read`, `grep`, `psql`, curl on `/api/*` |
| Implement | editor, EF migrations, `dotnet`, `npm` |
| Test | xUnit (`backend.tests`), Playwright (`tests`), psql assertions, curl |
| Verify acceptance | build, lint, backend suite, Playwright suite, screenshots |

Screenshots and exports go to `evidence/`. Nothing containing credentials or live
customer records is committed.

## 5. Document set

| Document | Purpose |
|---|---|
| `EXECUTION_MASTER_PLAN.md` | This plan, phases and gates |
| `PAGE_BY_PAGE_TRACKER.md` | One row per page, status per discipline |
| `PAGE_INSPECTION_EVIDENCE.md` | What was observed on each live page |
| `IMPLEMENTATION_GAP_ANALYSIS.md` | Source vs current AIMSCams vs Enterprise |
| `ACCEPTANCE_TEST_RESULTS.md` | Commands, results and evidence per acceptance |
| `BLOCKERS_AND_DECISIONS.md` | Blockers A-D, decisions and open questions |
| `SOURCE_API_INVENTORY.md` | Source endpoints observed in code |
| `SOURCE_DATABASE_MAPPING.md` | Source models mapped to Enterprise entities |
| `SOURCE_WORKFLOW_INVENTORY.md` | Workflows and state machines observed in source |
| `REPLICATION_MATRIX.md` | Module-level coverage matrix |
| `SOURCE_PAGE_INVENTORY.md` | Raw page list with per-page status |
| `MASTER_PROGRESS.md` | Current phase and last verified milestone |

## 6. Acceptance gate

A page is `VERIFIED` only when all applicable items pass:

1. Live page inspected; evidence recorded.
2. Original AIMSCams audited for the same behaviour.
3. Enterprise audited; gap analysis written.
4. Frontend implemented and reachable from real navigation.
5. Backend implemented with source-derived rules.
6. PostgreSQL persistence verified by a real read after write.
7. Permissions enforced on the API, not only hidden in the UI.
8. Audit event written where the source writes one.
9. Loading, empty, error and forbidden states implemented.
10. Backend tests pass.
11. Playwright test passes on desktop and mobile.
12. Build and lint pass.
13. Source comparison completed and intentional differences documented.
14. Tracker and progress documents updated.
15. Work committed in a logical unit.

If a mandatory item fails, the page stays `IN_PROGRESS` or `BLOCKED`. It is never
marked `VERIFIED`.

## 7. Phase and page sequence

### Phase 0 - Application foundation

Pages and capabilities:

1. Route table mirroring the live navigation.
2. Authenticated route guard on every route.
3. Shared API client with error envelope and 401/403 handling.
4. Shared UI primitives: page header, data grid, filter bar, modal, toast,
   empty/error/forbidden states, currency and date formatting.
5. Permission-aware navigation.
6. Convert `/dashboard` and `/clients` onto the router without behaviour change.

Acceptance: navigation never reloads the document; unauthenticated deep links
redirect to sign-in; `/dashboard` and `/clients` behave exactly as before.

### Phase 1 - Settings and configuration

Pages: General, Accounting, Branches, Products (loan, savings, interest, fees),
Policies (credit, membership, holidays), Auto debit, Users, Roles, Services.

Dependency: none beyond Phase 0. Everything else depends on this phase.

### Phase 2 - Clients

Pages: list, create, detail, edit, groups, group detail, KYC documents, activation.

Dependency: Phase 1 branch and product references.

### Phase 3 - Savings

Pages: savings account list, open, detail, status management, history.

Dependency: Phase 1 savings products and interest configuration.

### Phase 4 - Loan applications and loans

Pages: application list, create wizard, detail, edit, approval, loan list, loan
detail, schedule, disbursement, repayment.

Dependency: Phase 1 loan products, credit policy, fees; Phase 2 clients; Phase 3
savings where repayment source is required.

### Phase 5 - Transactions and teller

Pages: teller transaction, teller history, till sessions, requests, all transactions,
online transactions, online reconciliation.

Dependency: Phase 2-4 accounts and loans.

### Phase 6 - Accounting

Pages: chart of accounts, entries, ledger entries, asset types, fixed assets,
report hub and 17 accounting reports.

Dependency: Phase 5 movements and posting outbox.

### Phase 7 - Requests

Page: request inbox and processing.

Dependency: Phase 5 request creation.

### Phase 8 - Messages

Pages: message hub, templates, send, logs, segments, segment create, users list,
credit recharge.

Dependency: Phase 1 service provider configuration.

### Phase 9 - Campaigns

Pages: run campaign, active campaigns.

Dependency: Phase 8 messaging.

### Phase 10 - Imports

Pages: import hub, member, account, transaction, each with new/upload and history.

Dependency: Phase 2-5 entity definitions.

### Phase 11 - Reports

Pages: 24 loan, 3 savings, 4 transaction, 2 client, 15 MSP, 2 statement, plus hubs.

Dependency: all data-producing phases.

### Phase 12 - Dashboard, business account, system logs

Pages: dashboard overview/members/loans, business account, system logs.

Dependency: Phases 3-6 for real metrics.

## 8. Per-page execution loop

For page N:

1. Open the live page, capture route, controls, fields, states and requests.
2. Read the corresponding source page and API service.
3. Read the Enterprise equivalent, or record that it does not exist.
4. Write the gap table in `IMPLEMENTATION_GAP_ANALYSIS.md`.
5. Implement database, backend and frontend.
6. Test with psql, backend tests and Playwright.
7. Reopen the live page and compare behaviour.
8. Run the acceptance gate.
9. Update the tracker, evidence, results and progress documents.
10. Commit.
11. Move to page N+1 without waiting.

## 9. Commit policy

- One logical unit per page or tightly coupled page pair.
- Commit message states the page and the verified behaviour.
- No commit that only adds a placeholder.
- Push to `feature/staff-access` unless the user directs a different branch.
- If the remote moved, rebase and re-run the gates before pushing.

## 10. Current execution pointer

| Field | Value |
|---|---|
| Phase | Phase 0 |
| Page | Routing, guard, API client, primitives, permission navigation |
| State | In progress |
| Next | Phase 1 Settings, starting with Branches |

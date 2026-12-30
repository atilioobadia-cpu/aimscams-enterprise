# Phase 1 evidence log (OpenCode capture)

Status: **IN PROGRESS / UNVERIFIED for acceptance** (Codex visible-browser acceptance still required per AGENTS.md).

- Date: 2026-12-20
- Browser: Chrome DevTools MCP (live app)
- App: http://localhost:5173
- Viewports: 1440x900 (desktop route sweep), 390x844 (mobile samples)
- Shell sync change: token-based shell/navigation CSS pass in src/dashboard-preview.css

## Desktop route sweep (1440x900) - captured

All 38 visible sidebar routes captured in docs/ui-modernization/evidence/phase1/routes/:
- /dashboard, /clients
- /account/loan-application, /account/loan, /account/saving
- /transaction/teller-transaction, /transaction/online-transaction, /transaction/all-transaction
- /accounting/chart-of-accounts, /accounting/entries, /accounting/ledger-entries, /accounting/assets, /accounting/fixed-asset, /accounting/reports
- /requests, /messages
- /campaigns, /active-campaigns
- /reports/loan, /reports/saving, /reports/transaction, /reports/client, /reports/msp, /reports/statement
- /import/member, /import/account, /import/transaction
- /core/wba/business-account
- /settings/account, /settings/regulatory-profile, /settings/accounting-settings, /settings/branch, /settings/products, /settings/policies, /settings/auto-debit, /settings/administrator, /settings/role, /settings/service-provider

## Nested report routes (1440x900) - captured

73 nested report routes captured in docs/ui-modernization/evidence/phase1/reports/ (accounting reports + report subpages under loan/saving/transaction/client/msp/statement).

## Shell/interaction evidence
- 13-nav-expanded.png (expanded nav groups)
- 14-sidebar-collapsed.png (collapsed sidebar)
- 15-mobile-dashboard.png, mobile-dashboard.png, mobile-clients.png, mobile-settings.png

## Checks
- 
pm run typecheck: PASS
- 
pm run build: PASS

## Not accepted yet
- Codex-owned visible in-app browser verification not completed.
- No route marked PASS by owner.
- Full accessibility/QA/security/perf gate not completed for Phase 1.
- This log is evidence capture only.
## Codex shell navigation continuation

- Visible route: `http://localhost:5173/dashboard`
- Verified header: Mafanikio branding, Tanzania/English, branch, profile.
- Verified parent navigation expansion: Accounts, Transactions, Accounting,
  Campaigns, Reports, Import, Settings.
- Verified nested links for each expanded parent, including report categories,
  import types, settings destinations, and profile menu actions.
- Typecheck: PASS.
- Build: PASS.
- Status: `UNVERIFIED` pending full route-by-route shell, responsive,
  interaction, console, and accessibility evidence.

## Approved partial handoff

- Phase 1 implementation is accepted for provisional continuation.
- Manual review and remaining Codex-visible route evidence are still pending.
- This is not a Phase 1 `PASS`; unresolved issues remain open for manual
  follow-up and final systemwide acceptance.

## React Branch form return check — 2026-12-22

- Visible route: `http://localhost:5173/settings/branch/add`.
- Form fields observed: branch name, branch code, street address, region, district, ward, employees, default-branch toggle, opening-hours step, and special-dates step. No Institution, Company, or Ledger Code field is present in this React form.
- Interaction: clicked Continue with required fields empty. The wizard stayed on Details and displayed the required-field alert for Branch name. No record was saved.
- Status: `UNVERIFIED` for full route acceptance. This check covers only the initial empty-form validation. Responsive, keyboard, recovery, save, edit, console, and accessibility checks remain open.

## Invitation acceptance UI — 2026-12-29

- Route: `http://localhost:5173/accept-invitation#token=ui-check-token`
- Viewport: 1280x720, visible in-app browser.
- Observed: The form renders without waiting for `/api/auth/me`; the invitation token is prefilled and read-only, password and confirmation fields are editable, and the submit button remains disabled until required values are supplied.
- Change: `AccessRoute` now renders the public invitation form immediately. The API is still required when the user submits the new password.
- Status: `PASS` for the public route render and token-field behavior at this viewport; `UNVERIFIED` for narrow viewport, keyboard flow, and successful submission because the API is unavailable.

## Dashboard responsive follow-up — 2026-12-29

- Route: `http://localhost:5173/dashboard`.
- Viewports: 1280x720 desktop and 390x844 mobile, visible in-app browser; temporary viewport override was reset afterward.
- Observed: Overview loaded with four metric cards and three chart panels. At desktop width the cards fit in one row. On mobile, cards stack and the Overview, Members, and Loans tabs fit within the tab row. The document width matched the viewport at both sizes; metric and tab content stayed within the page.
- Fix: Constrained the dashboard tab wrapper and panel to the page width, and reduced mobile tab padding so all three labels fit.
- Status: `PASS` for dashboard Overview layout and page-edge behavior at these viewports. Members and Loans tab content, chart interactions, and keyboard navigation remain `UNVERIFIED`.

## Invitation acceptance API follow-up — 2026-12-29

- The API was restored after the prior invitation acceptance capture. The dashboard authenticated and loaded in the visible browser. The acceptance form was not submitted during this dashboard pass, so successful password setup remains `UNVERIFIED` here.

## Client and loan application UI sweep — 2026-12-29

- `/clients`, browser viewport 959x541: visible toolbar, filters, 11 saved rows, 10-per-page pagination, and the right-side Actions column were inspected. Horizontal scrolling stayed inside the table container and exposed the remaining columns. `PASS` for the visible list layout, table scrolling, and pagination at this viewport; narrow viewport and row actions remain `UNVERIFIED`.
- `/account/loan-application`, browser viewport 959x541: visible status tabs, wrapped filter row, empty result state, internal table scrollbar, and pagination. `PASS` for the visible list layout at this viewport; filter interactions and status tabs remain `UNVERIFIED`.
- Opened New loan application without entering or saving data. The wizard shows all eight sections as required. Clicking Next with the client and product empty kept the form on Application details and showed “Select both a client and a loan product before continuing.” `PASS` for first-step required validation; later-step validation and responsive wizard behavior remain `UNVERIFIED`.
- The empty wizard was left open for user handoff.

## Loan, savings, teller, and request list sweep — 2026-12-29

- `/account/loan`, viewport 1280x720: Active, New, and Closed views were opened. The Active table's horizontal scroll reveals the rightmost Actions column; pagination remains aligned inside the panel. New showed one saved loan with a 4-month tenure; an older saved record displays 4 weeks. No loan data was changed. `PASS` for inspected list layout, tab switching, internal table scroll, and pagination; row actions and narrow viewport remain `UNVERIFIED`.
- `/account/saving`, viewport 1280x720: four saved rows, filters, Actions, and pagination fit in the panel. `PASS` for the visible list layout; creation flow and narrow viewport remain `UNVERIFIED`.
- `/transaction/teller-transaction`: New transaction category surface, History, and Requests were inspected. History and Requests showed one pending approval. Requester now displays the maker name instead of a UUID. No approval or transaction action was taken. `PASS` for inspected tab surfaces and list layout; transaction flows and narrow viewport remain `UNVERIFIED`.
- `/requests`: Pending, All pending, and Approved tabs were opened. Requester name is readable. The Approved tab's misleading “No pending requests found” message was corrected to “No approved requests found” and verified in the live page. `PASS` for inspected tab states and empty state; actions and narrow viewport remain `UNVERIFIED`.

## Dashboard parity pass — 2026-12-30

- Reference: authenticated live CAMS `/dashboard`; local route: `http://localhost:5173/dashboard`.
- Visible desktop inspection: Overview, Members, and Loans states at 1225x566. The local tab surface spans the content width; Overview metrics fit one row; Members and Loans filters fit one row without page-edge clipping.
- Narrow inspection: Loans state at 390x844. Tabs fit; metric cards stack; filters now use one column; chart remains within the page. The temporary viewport override was reset afterward.
- Change: Dashboard filter container is explicitly a grid at responsive breakpoints. This overrides a shared filter rule that had changed it to flex and caused cramped mobile wrapping.
- Difference from CAMS: local Loans shows two KPI cards while reference shows Loans Disbursed, Amount Disbursed, and Total Defaults. Local Overview trend also has no matching records, so its empty state remains. No data was fabricated.
- `git diff --check`: PASS. `npm run typecheck`: PASS. `npm run build`: PASS. No tests run.
- Status: `ISSUE` for Dashboard parity because the Loans Total Defaults card is missing. Narrow Overview and Members states, filter interactions, keyboard behavior, and chart interactions remain `UNVERIFIED`.

## Dashboard desktop KPI follow-up — 2026-12-30

- Scope: desktop only. Added a Total Defaults KPI to Loans, using the same `IsDefaultLoan` predicate as the existing defaults chart and loan product insights table, scoped to the dashboard's filtered loan accounts.
- Source checks: `npm run typecheck` PASS; `dotnet build backend/Aimscams.Enterprise.Api.csproj --no-restore` PASS; `npm run build` PASS; `git diff --check` PASS.
- Visible UI: `UNVERIFIED`. The Dashboard rendered “Dashboard data could not be read.” The guarded API startup script could not start because `%LOCALAPPDATA%\AIMSCAMS-Enterprise\postgres-dev-app.dpapi` is missing. No Dashboard KPI result was claimed.

## Dashboard desktop verification after credential restore — 2026-12-30

- API `/health/live`: 200; `/health/ready`: 200.
- Visible in-app browser route: `http://localhost:5173/dashboard`, desktop viewport 1280x720. Opened Overview, Members, and Loans.
- Observed: full-width dashboard tabs; Overview shows four KPI cards on one row; Members filter controls fit on one row and three KPI cards render; Loans filter controls fit on one row and all three KPIs render, including `Total defaults 0`. No page-edge clipping observed in the checked view.
- The Overview funds trend displays its real empty state because the local selected period has no trend rows. No reference values were copied into local data.
- Status: `PASS` for the inspected desktop Dashboard layout and KPI visibility. Chart/filter interactions and keyboard behavior remain `UNVERIFIED`. No mobile inspection performed in this pass.

- Desktop follow-up: the first visible KPI check exposed Amount Disbursed clipping with three cards in a four-column grid. Changed the metrics grid to auto-fit the available cards. Rechecked the visible Loans tab at 1280x720: all three cards now expand evenly and `TZS 2,750,000` fits inside its card. `npm run build` and `git diff --check` pass after this adjustment.

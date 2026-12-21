# Phase 0 — Audit and baseline

Date: 2026-03-20
Branch: `codex/aimscams-ui-redesign`

## 1. What was inspected (source of truth)
- Running app: `http://localhost:5173` (Vite dev server) + local API `http://127.0.0.1:5042`.
- Entry/shell/routes: `src/App.tsx`, `src/ShellLayout.tsx`, `src/ShellHeader.tsx`, `src/ShellSidebar.tsx`, `src/style.css`, `src/ui/ui.css`, `src/ui/reference-ui.css`, `src/dashboard-preview.css`.
- Tokens: `src/tokens.css`.
- Shared UI: `src/ui/*` (ActionButton, PopupSelect, DatePicker, Pagination, ColumnVisibilityMenu, DataGrid/ReportPage patterns).
- Reference report: `src/accounts/ReportPage.tsx`, `src/accounts/AllLoanReportPage.tsx`, `src/accounts/reports.css`.
- Representative pages/screens captured: Dashboard, All Loan Report, Clients, Teller Transaction.

## 2. Baseline screenshots (captured)
Stored in `docs/ui-modernization/screenshots/phase-0/`:
- `dashboard-desktop.png` (1440x900)
- `dashboard-tablet.png` (768x1024)
- `dashboard-mobile.png` (390x844)
- `all-loan-desktop.png` (1440x900)
- `all-loan-tablet.png` (768x1024)
- `all-loan-mobile.png` (390x844)
- `clients-desktop.png` (1440x900)
- `clients-mobile.png` (390x844)
- `teller-desktop.png` (1440x900)
- `teller-mobile.png` (390x844)

Note: captured by browser emulation/viewport resize (not physical devices).

## 3. Existing design baseline (from code)

### Colors (AIMSCAMS, preserved)
- Primary/action: `--color-blue #087bb5`, `--color-blue-strong #006da3`, focus `#0786c7`.
- App/surfaces: app bg `#eeeeef`, surface `#ffffff`, sidebar `#e9e9ea`, panel alt `#e4f4fc`.
- Text: primary `#202a35`, muted `#536170`, dim `#6b7785`.
- Borders: `#c9cbd0` / strong `#aeb2b8`.
- Semantic: success `#2e7d32`, warning `#a85c00`, danger `#b42318`.

### Typography
- Family: Roboto (`--font-family`).
- Sizes: base 13px, small/micro 12px, title 16px.

### Spacing / dimensions (current)
- Spacing tokens: 4/8/12/16/24 (20/32/40 added additively in Phase 1).
- Controls/buttons/rows: 32px; tab 40px; appbar 48px; panel title 38px.
- Sidebar: 200px expanded, 56px collapsed.
- Radius: 2px (global), menu shadow present.

## 4. Layout / UI issues observed (baseline)
- **Inconsistent shell styling sources:** `reference-ui.css` and `dashboard-preview.css` both define shell/page styles; risk of drift and uneven pages.
- **Dense legacy control sizing:** 32px controls/rows everywhere; functional but visually tight versus modern SaaS target.
- **Table-heavy pages lack modern hierarchy:** filters/tables/panels are functional but visually flat and inconsistent across modules.
- **Mixed panel treatments:** some pages use white cards, others gray/legacy panel patterns.
- **Responsive risk areas:** wide data tables, filter rows, and dialogs/wizards need systematic breakpoint behavior (horizontal scroll must remain inside table containers only).
- **Component consistency risk:** shared primitives exist, but page-level CSS overrides are common.

## 5. Functional testing baseline
- `npm run build`: PASS (verified in this session).
- `npm run lint`: FAIL (pre-existing baseline; 80 errors / 16 warnings / 63 infos reported, many unrelated files).
- `npm test` (full Playwright): NOT run in this baseline pass (time/size); to be run as phase verification smoke/full as needed.
- Targeted tests previously passing in session: report workflow subset and transaction/savings/loan schedule regression tests.

## 6. Risks / constraints for modernization
- Must preserve AIMSCAMS colors/branding/Roboto, routes, fields, workflows, APIs/DB, calculations/posting, permissions, audit.
- Shared CSS has cascade overlap; changes must be scoped/incremental and browser-verified.
- Do not claim visual completion from build success.

## 7. Phase 0 exit status
Baseline inspected and captured. Ready for Phase 1 foundation hardening (without behavior changes).

## 8. Systemwide restart status — 2026-12-21

Phase 0 has been reopened under the mandatory systemwide verification contract.
The route registry currently contains 52 top-level routes and 55 nested route
patterns. These counts are an inventory starting point, not verification
evidence. Every route and surface must be opened and interacted with visibly by
Codex before Phase 0 or any later phase can pass.

Current Phase 0 status: **UNVERIFIED**.

Known standard conflict requiring resolution before approval:

- `ui-direction.md` still contains older movable-dialog guidance, while the
  current owner direction in `AGENTS.md` requires fixed, non-draggable dialogs.
  The fixed-dialog rule is authoritative and this document must be reconciled
  before Phase 0 approval.
- Existing baseline screenshots are historical artifacts only; they cannot be
  used as current systemwide evidence.

## 9. Live evidence started

Visible in-app browser checks performed by Codex:

| Route | Live observation | Status |
|---|---|---|
| `/dashboard` | Loading state appeared first, then the Mafanikio header, blue navigation shell, active Dashboard navigation, dashboard tabs, metric panels, charts and empty-state panels rendered. | `UNVERIFIED` pending full systemwide sweep |
| `/settings/branch` | Mafanikio header, sidebar, Branches title, search/filter controls, table headers/rows, column control and pagination rendered. | `UNVERIFIED` pending full systemwide sweep |
| `/clients` | Shell rendered; route currently shows the Clients heading with an empty table surface and page-size control. | `UNVERIFIED` pending full systemwide sweep |
| `/account/loan` | Shell rendered after loading; Loans tabs, filters, export/print actions, table rows, status cells and pagination rendered. | `UNVERIFIED` pending full systemwide sweep |
| `/transaction/teller-transaction` | Shell rendered; Teller workspace tabs and transaction category actions rendered. | `UNVERIFIED` pending full systemwide sweep |
| `/accounting/chart-of-accounts` | Shell rendered; chart actions, accounting period selector and account hierarchy rendered. | `UNVERIFIED` pending full systemwide sweep |
| `/requests` | Shell rendered; request tabs, search/filter actions, table, pending row and pagination rendered. | `UNVERIFIED` pending full systemwide sweep |
| `/messages` | Shell rendered; message service tabs, filters, empty log state, service status and pagination rendered. | `UNVERIFIED` pending full systemwide sweep |
| `/reports/loan` | Shell rendered; Loan reports hub exposed 27 report links. | `UNVERIFIED` pending nested-report sweep |

Nested loan reports visibly opened in this sweep segment (heading and route
surface observed): `AccruedInstallments`, `AccruedInterest`, `ActiveLoan`,
`AllLoan`, `DeferredInterest`, `ExpectedLoanRepayments`,
`ExpectedPaymentByDate`, and `ExpectedRepayment`. Each remains `UNVERIFIED`
until its required interactions, states, responsive viewports, and the full
systemwide gate are complete.

Additional nested loan reports opened and observed with live tables and/or
filters: `FeeStatus`, `Guarantors`, `IssuedLoansAndArrears`, and `LoanAging`.
These remain `UNVERIFIED` pending the same full evidence requirements.

Also opened and observed: `LoanArrears`, `LoanDisbursement`, and `LoanInsurance`.

Account routes opened in the current sweep: `/account/saving`,
`/account/saving/transactions`, and `/account/member-exit` rendered their
headings/surfaces. `/account/early-settlement` rendered the shared error state
`Could not load loans.` with `Try again`; it is recorded as `ISSUE` pending
diagnosis and re-verification.

The Early Settlement issue was fixed by switching the page to the existing
authorized `/api/access/loan-accounts` endpoint and normalizing its account
fields. A current visible check now renders the Early settlement heading, loan
selector with two loan options, settlement amount field, and Submit settlement
action. The prior issue is resolved; the route remains `UNVERIFIED` only until
the full systemwide interaction and responsive sweep is complete.

Also opened: `/account/write-off`, `/account/guarantors`, `/account/groups`,
and `/account/arrears`. Their headings and primary surfaces rendered; all
remain `UNVERIFIED` pending interaction and responsive checks.

Additional routes opened: `/account/overpayments`, `/account/restructuring`,
`/transaction/online-transaction`, and `/transaction/all-transaction`.
Their headings and primary surfaces rendered; all remain `UNVERIFIED` pending
interaction and responsive checks.

Accounting routes opened: `/accounting/entries`, `/accounting/ledger-entries`,
`/accounting/assets`, and `/accounting/fixed-asset`. Their route headings were
observed; Fixed assets was still in its loading transition at first capture and
requires a follow-up state check before it can be accepted.

The Fixed Assets follow-up rendered its table, empty connected-service state,
search, column control, and pagination. Accounting report routes opened in this
segment: `/accounting/reports/TrialBalanceReport`,
`/accounting/reports/ComprehensiveTrialBalance`,
`/accounting/reports/IncomeStatement`, and
`/accounting/reports/LedgerStatement`. Each remains `UNVERIFIED` pending
required interactions, states, and responsive checks.

Campaign, Import, Business Account and Settings routes opened in the current
segment: `/campaigns`, `/active-campaigns`, `/import/member`, `/import/account`,
`/import/transaction`, `/core/wba/business-account`, `/settings/account`, and
`/settings/regulatory-profile`. Each rendered its expected heading/surface
after loading and remains `UNVERIFIED` pending full interactions and responsive
evidence.

Remaining Settings routes opened: `/settings/accounting-settings`,
`/settings/branch`, `/settings/products`, `/settings/policies`,
`/settings/auto-debit`, `/settings/administrator`, `/settings/role`, and
`/settings/service-provider`. Their route headings and primary surfaces were
observed; they remain `UNVERIFIED` pending full interactions, nested forms,
states, and responsive evidence.

These observations are current route evidence only. They do not approve Phase 0
because the remaining registered routes, nested routes, modules, states,
interactions and responsive viewports still require visible verification.

Report and application hubs opened: `/account/loan-application`,
`/accounting/reports`, `/reports/saving`, `/reports/transaction`,
`/reports/client`, `/reports/msp`, and `/reports/statement`. Their nested links
were enumerated from the live hubs; each nested route still requires its own
visible route, interaction, state, and responsive evidence.

Nested report routes opened in this segment: `/reports/transaction/DailyTransaction`,
`/reports/transaction/Expense`, `/reports/transaction/FeesIncome`,
`/reports/transaction/ReversedTransaction`, `/reports/client/ClientList`,
`/reports/client/MemberVerification`, `/reports/statement/AccountStatement`,
and `/reports/statement/MemberStatement`. All remain `UNVERIFIED` pending
interaction and responsive checks.

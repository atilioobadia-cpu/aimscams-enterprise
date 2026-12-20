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

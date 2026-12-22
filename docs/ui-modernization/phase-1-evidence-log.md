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

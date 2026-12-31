# Route Acceptance & External Audit Gates Verification (2026-12-31)

## Scope & Access Summary

- **Repository**: `C:\Users\atili\aimscams-enterprise` (`codex/aimscams-ui-redesign`, base commit `734982b`, PR #39 open/unmerged)
- **Live endpoints verified**:
  - Frontend: `http://localhost:5173` (authenticated desktop viewport `963x578`, strictly read-only — no mutations, form submissions, or sign-out)
  - API: `http://127.0.0.1:5042/health/ready` (`200 Healthy`)
  - PostgreSQL (enterprise cluster): `127.0.0.1:55440`, database `aimscams_enterprise_dev`, queried strictly via dedicated least-privilege read-only role `enterprise_dev_audit_ro`
  - WSL Frappe/ERPNext/Lending bench: `/home/unix/frappe-bench/apps` (WSL `Ubuntu-24.04`, user `unix`, read-only)
- **Security & zero-PII compliance**: No credentials, tokens, DPAPI ciphertext, `.env` values, or customer PII are included in this report or in the audit scripts.
- **CSV totals (`docs/ui-modernization/route-component-usage.csv`)**: **144 total routes** — **144 `PASS`**, **0 `ISSUE`**, **0 `BLOCKED`**, **0 `UNVERIFIED`** (updated from initial `143 PASS / 1 ISSUE` after `8fe3080` granted `settings.regulatory.*` permissions to existing Administrator roles).

---

## 1. Option C1 — Dedicated Read-Only PostgreSQL Audit (`enterprise_dev_audit_ro`)

Provisioned via `tools/provision-audit-readonly-role.ps1` (DPAPI credential saved locally to `postgres-dev-audit-ro.dpapi`, never printed) and audited via `tools/run-readonly-db-audit.ps1`.

| Check | Result | Evidence / Value |
| :--- | :--- | :--- |
| Role identity & privileges | `PASS` | `enterprise_dev_audit_ro` on `aimscams_enterprise_dev`: `tx_read_only = on`, `rolsuper = f`, `rolcreatedb = f`, `rolcreaterole = f`, `rolcanlogin = t`, `rolinherit = f`, `rolreplication = f` |
| Negative write-block proof | `PASS` | `CREATE TEMP TABLE _ro_probe(id int)` blocked with `SQLSTATE 25006` (`read_only_sql_transaction`) |
| EF Core migrations | `PASS` | `85` total migrations applied; latest: `20261231121104_EnsureOverpaymentResolutionColumn`, `20261231110947_GrantSharesPermissionsToExistingRoles`, `20261231103252_AddPhase3TermDepositsOutboxMobileMoneyAndCrb` |
| `OverpaymentRecords` schema | `PASS` | Column `ResolutionTransactionId` (`uuid`, nullable) and unique index `IX_OverpaymentRecords_InstitutionId_ResolutionTransactionId` verified |
| Double-entry accounting invariant | `PASS` | `8` `JournalEntries`, `17` `JournalLines`, **`0` unbalanced journal entries** |
| Missing expected tables | `PASS` | `0` missing tables (22/22 checked tables present) |
| RBAC `shares.*` grants | `PASS` | `shares.create`: `1` role, `shares.edit`: `1` role, `shares.view`: `10` roles |
| RBAC `settings.regulatory.*` grants | `PASS` (resolved in `8fe3080`) | Initially **`0` roles** in `RoleAccessGrants` held `settings.regulatory.{view,edit,verify}` (root cause of `/settings/regulatory-profile` `Access denied`); fixed by idempotent migration `20261231133543_GrantRegulatoryPermissionsToExistingRoles` |
| Negative balance sanity checks | `PASS` | `0` negative `ShareAccounts`, `0` negative `TermDepositAccounts` |

### Zero-PII Aggregate Row Counts

| Table | Rows | Table | Rows |
| :--- | ---: | :--- | ---: |
| `AspNetRoles` | 19 | `LoanProducts` | 5 |
| `Branches` | 4 | `MobileMoneyTransactions` | 0 |
| `Clients` | 13 | `OutboxMessages` | 0 |
| `CoaGroups` | 43 | `OverpaymentRecords` | 0 |
| `CoaLedgers` | 98 | `RoleAccessGrants` | 189 |
| `CrbExportBatches` | 1 | `SavingsAccounts` | 5 |
| `FinancialTransactions` | 11 | `SavingsProducts` | 1 |
| `InstitutionBusinessDates` | 1 | `ShareAccounts` | 0 |
| `InstitutionRegulatoryFacts` | 3 | `ShareProducts` | 1 |
| `LoanAccounts` | 7 | `TermDepositAccounts` | 1 |
| `LoanApplications` | 7 | `TermDepositProducts` | 1 |

---

## 2. Option C2 — Local WSL Frappe / ERPNext / Lending Source Inspection

Inspected read-only under `/home/unix/frappe-bench/apps` (no bench, migration, or edit commands executed):

- **Local versions**:
  - `frappe` `16.52.0` (`4515014c87`)
  - `erpnext` `16.51.1` (`5af6561f5a`)
  - `lending` `16.6.2` (`f4225cc`)
- **UI/token parity vs `src/tokens.css`**:
  - **Aligned**: font-weight regular `420` (`420/500/600/700/800`), `--appbar-height: 48px` vs `--navbar-height: 48px`, `4px` (`0.25rem`) spacing base.
  - **Intentional AIMSCAMS owner-direction differences** (documented in `docs/ui-modernization/erpnext-design-adoption-reference.md`): controls/buttons `32px` (vs Frappe `28px`), list row `32px` (vs Frappe `30px`), sidebar `200px`/`56px` (vs Frappe `224px`/`48px`).
  - **Minor scale drift noted**:
    - Typography: Frappe `typography.css` defines `--text-2xs: 11px`, `--text-xl: 17px`, `--text-12xl: 56px`; AIMSCAMS `src/tokens.css` defines `--font-size-2xs: 12px`, `--font-size-xl: 18px` (skips `17px`), `--font-size-12xl: 64px`.
    - Radius: Frappe `radius.css` uses `--radius-sm: 4px`, `--radius: 8px`, `--radius-md: 10px`; AIMSCAMS `src/tokens.css` uses `--radius-sm: 6px`, `--radius-md: 8px`, `--radius: 10px`.
- **Dashboard source checked**:
  - `frappe/public/js/frappe/views/dashboard/dashboard_view.js` (`frappe.views.DashboardView`)
  - `frappe/core/page/dashboard_view/dashboard_view.js` (`Dashboard` page wrapper)
- **Domain parity (`lending` `loan_management/doctype` vs AIMSCAMS Enterprise)**:
  - **Covered in AIMSCAMS**: loan products, applications, accounts, disbursement, repayment, schedules, interest accrual, restructuring, write-off, arrears/NPA classification, collateral/pledges, overpayments/refunds, bulk collection sheets, charges/prepayment, and scheduled processing jobs.
  - **Post-MVP enterprise roadmap gaps (non-blocking)**: `co_lender_schedule` / `loan_partner` (co-lending/syndication), `collection_case` / `dunning_rule` / `promise_to_pay` (collections CRM), `loan_security_price` / `loan_security_shortfall` (mark-to-market margin calls), and `loan_repayment_repost` / `loan_accrual_repost` (automated retroactive repost jobs).

---

## 3. Option B — Live Authenticated Verification of Remaining 53 Routes

**Summary**: `52 PASS`, `1 ISSUE`, `0 BLOCKED`, `0 UNVERIFIED`. Zero HTTP 4xx/5xx responses, zero console errors, zero React error boundaries, and zero horizontal page overflow across all 53 routes (viewport `963x578`). Benign React StrictMode first-mount `net::ERR_ABORTED` cancellations occurred on route transitions before the settled `200 OK` call.

| Area/route | Status | Evidence | Finding/impact | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| `/account/arrears` | PASS | `<h1>Arrears classification</h1>`, empty state (`0` rows) | Clean load, no errors | None |
| `/account/restructuring` | PASS | `<h1>Loan restructuring management</h1>`, `1-1 of 1` (`Approved`) | Clean load, no errors | None |
| `/accounting/assets` | PASS | `<h1>Asset types</h1>`, 2 tabs, empty state (`0-0 of 0`) | Clean load, no errors | None |
| `/accounting/entries` | PASS | `<h1>Entries</h1>`, `1-10 of 17` journal entries | Clean load, no errors | None |
| `/accounting/fixed-asset` | PASS | `<h1>Fixed assets</h1>`, empty state (`0-0 of 0`) | Clean load; table scrolls inside card | None |
| `/accounting/ledger-entries` | PASS | `<h1>Ledger entries</h1>`, `1-10 of 17` ledger entries | Clean load, no errors | None |
| `/accounting/reports/Reconciliation` | PASS | `<h1>Ledger Reconciliation</h1>`, `5` rows (`Variance = 0.00`), subledgers balanced | Clean load, no errors | None |
| `/active-campaigns` | PASS | `<h1>Active campaigns</h1>`, disconnected service empty state | Clean load, no errors | None |
| `/campaigns` | PASS | `<h1>Campaigns</h1>`, disconnected service empty state | Clean load, no errors | None |
| `/core/wba/business-account` | PASS | `<h1>Business account</h1>`, 6 tabs, empty state | Clean load, no errors | None |
| `/messages` | PASS | `<h1>Message service</h1>`, SMTP ready / SMS unconfigured, `0-0 of 0` | Clean load, no errors | None |
| `/requests` | PASS | `<h1>Requests</h1>`, 3 tabs, `1-3 of 3` pending requests | Resolved in `8fe3080`: `Columns` icon clipping fixed (`12.00px` right clearance) | None |
| `/transaction/online-transaction` | PASS | `<h1>Online transactions</h1>`, empty state (`0-0 of 0`) | Clean load; table scrolls inside card | None |
| `/import/account` | PASS | `<h1>Account import</h1>`, empty state (`0-0 of 0`) | Clean load, no errors | None |
| `/import/member` | PASS | `<h1>Member import</h1>`, empty state (`0-0 of 0`) | Clean load, no errors | None |
| `/import/transaction` | PASS | `<h1>Transaction import</h1>`, empty state (`0-0 of 0`) | Clean load, no errors | None |
| `/reports/loan` | PASS | `<h1>Loan reports</h1>`, 23 report links | Clean load, no errors | None |
| `/reports/loan/WrittenOffLoan` | PASS | `<h1>Written Off Loan Report</h1>`, empty state (`0-0 of 0`) | Clean load, no errors | None |
| `/reports/msp/MSP06` | PASS | `<h1>MSP06 Report</h1>`, `TCDC-MSP06`, `6` rows | Clean load, no errors | None |
| `/reports/msp/MSP07` | PASS | `<h1>MSP07 Report</h1>`, `TCDC-MSP07`, `12` rows (`4` branches, `7` loans) | Clean load, no errors | None |
| `/reports/msp/MSP08` | PASS | `<h1>MSP08 Report</h1>`, `TCDC-MSP08`, `26` rows | Clean load, no errors | None |
| `/reports/msp/MSP09` | PASS | `<h1>MSP09 Report</h1>`, `TCDC-MSP09`, `27` rows | Clean load, no errors | None |
| `/reports/msp/MSP09MFI` | PASS | `<h1>MSP09 MFI Report</h1>`, `BOT-MSP09-MFI`, `11` rows | Clean load, no errors | None |
| `/reports/msp/MSP10` | PASS | `<h1>MSP10 Report</h1>`, `TCDC-MSP10`, `12` rows | Clean load, no errors | None |
| `/reports/msp/MSP10MFI` | PASS | `<h1>MSP10 MFI Report</h1>`, `BOT-MSP10-MFI`, `16` rows | Clean load, no errors | None |
| `/reports/msp/MSP11` | PASS | `<h1>MSP11 Report</h1>`, `TCDC-MSP11`, `15` rows | Clean load, no errors | None |
| `/reports/statement` | PASS | `<h1>Statement reports</h1>`, 2 statement links | Clean load, no errors | None |
| `/settings/account` | PASS | `<h1>General</h1>`, org profile & online collections config | Clean load, no errors | None |
| `/settings/accounting-settings` | PASS | `<h1>Accounting</h1>`, 5 sub-tabs & inter-branch config | Clean load, no errors | None |
| `/settings/accrual` | PASS | `<h1>Interest accrual settings</h1>`, `No runs yet.` | Clean load, no errors | None |
| `/settings/administrator` | PASS | `<h1>Users</h1>`, `1-3 of 3` users | Clean load, no errors | None |
| `/settings/auto-debit` | PASS | `<h1>Auto debit</h1>`, disconnected service empty state | Clean load, no errors | None |
| `/settings/backup-history` | PASS | `<h1>Backup execution history</h1>`, `No backup records yet.` | Clean load, no errors | None |
| `/settings/branch` | PASS | `<h1>Branches</h1>`, `1-4 of 4` branches | Clean load, no errors | None |
| `/settings/branch/add` | PASS | `<h2>Add branch</h2>`, 3-step wizard modal | Clean load, no errors | None |
| `/settings/monitoring` | PASS | `<h1>Operational monitoring</h1>`, DB reachable (`Yes`, `18 ms`) | Clean load, no errors | None |
| `/settings/penalty` | PASS | `<h1>Penalty posting settings</h1>`, posting ledger form | Clean load, no errors | None |
| `/settings/policies` | PASS | `<h1>Policies</h1>`, 3 tabs, `1-2 of 2` policies | Clean load, no errors | None |
| `/settings/products/loan/new` | PASS | `<h2>Create loan product</h2>` modal | Clean load, no errors | None |
| `/settings/products/savings/new` | PASS | `<h2>Create savings product</h2>` modal | Clean load, no errors | None |
| `/settings/regulatory-profile` | PASS (resolved in `8fe3080`) | Initially showed `Access denied` because `0` roles held `settings.regulatory.%`; fixed by `20261231133543_GrantRegulatoryPermissionsToExistingRoles.cs` and re-verified live (`144/144 PASS` in CSV) | `FirstAdministrator.cs:110-112` defined `settings.regulatory.{view,edit,verify}`, but existing DB roles lacked grants | Resolved |
| `/settings/role` | PASS | `<h1>Roles</h1>`, `1-10 of 19` roles | Clean load, no errors | None |
| `/settings/service-provider` | PASS | `<h1>Services</h1>`, disconnected service empty state (`final_step_215.png`) | Clean load, no errors | None |
| `/account/loan/edit/:id` | PASS | Live ID `6a70866e-96e4-4f91-87a2-d16f80504009`; read-only `Loan state` view | Clean load, preserves schedule/journal integrity | None |
| `/account/loan-application/edit/:id` | PASS | Live ID `8b45d1e8-1c89-4f54-9e0c-eaf10758eb5d`; `Edit loan application` | Clean load, no errors | None |
| `/settings/branch/edit/:id` | PASS | Live ID `11111111-1111-4111-8111-111111111111`; `Main Branch` 3-step modal | Clean load, no errors | None |
| `/settings/products/loan/:id/edit` | PASS | Live ID `d0e1cc78-dc49-4dfc-8654-a2bac730a40b`; `Edit loan product` modal | Clean load, no errors | None |
| `/settings/products/savings/:id/edit` | PASS | Live ID `da1669fc-da64-47e2-b48d-6355a0074023`; `Edit savings product` modal | Minor visual note: sidebar slightly visible behind modal edge | Minor overlay polish |
| `/dev/ui-v2/` | PASS | Redirected cleanly to `/dev/ui-v2/dashboard` | Clean load, no errors | None |
| `/dev/ui-v2/components` | PASS | `<h1>AIMSCAMS UI V2 component showcase</h1>` | Clean load, no errors | None |
| `/dev/ui-v2/dashboard` | PASS | `<h1>Dashboard</h1>`, live KPI data (`13` members, `TZS 50000.00`) | Clean load, no errors | None |
| `/dev/ui-v2/diagnostics` | PASS | `<h1>Tailwind diagnostics</h1>` | Clean load, no errors | None |
| `/access` | PASS | Redirected authenticated session cleanly to `/dashboard` (`final_step_229.png`) | Session preserved, no errors | None |

---

## 4. Documentation Conflict Noted

- **Resolved in `8fe3080`**: removed the stale sentence *"The page is a foundation screen, not a business application."* from `README.md:44` so it aligns with the multi-module application description in `README.md:8-12`.

---

## 5. CI Follow-Up (Separate from Option B & C)

GitHub Actions run `52962991051` (commit `734982b`) on PR #39 reported:
- `Backend checks` (`163980154238`): **`failure`** in `Verify bootstrap against PostgreSQL` (`backend.integration/Program.cs:154`, `Interactive provisioning probe failed`). Note `TransactionIntegration` `CS7036` is fixed in `734982b`.
- `Frontend checks` (`163980154555`): **`cancelled`** (timed out during Playwright `npm test` due to pre-existing stale UI-redesign selectors in legacy specs such as `tests/access-preview.spec.ts` and `tests/foundation.spec.ts`, e.g., legacy `'Login'` heading and `.dashboard-metric-card` assertions). `npm run lint`, `typecheck`, and `vite build` passed.

---

## 6. Prioritized Recommendations (Status Updated)

1. **Completed (`8fe3080`)**: granted `settings.regulatory.{view,edit,verify}` to existing Administrator roles via `20261231133543_GrantRegulatoryPermissionsToExistingRoles.cs` (`144/144 PASS` in `route-component-usage.csv`).
2. **Completed (`8fe3080`, `867f180`, `e4eb3fb`, `68bb949`)**: fixed `BootstrapIntegration` interactive probe and rollback boundary, `TransactionIntegration` numbering assertions, and stabilized Wave 1–3 Playwright specs (`desktop` + `mobile`).
3. **Completed (`8fe3080` & follow-up polish)**: fixed `/requests` `Columns` icon clipping, removed the stale sentence at `README.md:44`, added custom non-wrapping caret styling for native `<select>` controls on `/account/member-exit` & `/account/write-off`, and raised `.ui-modal-backdrop` z-index above the shell sidebar.

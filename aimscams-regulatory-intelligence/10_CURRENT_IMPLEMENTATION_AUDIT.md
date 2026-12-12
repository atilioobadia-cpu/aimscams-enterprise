# AIMSCams current implementation audit (static)

**Audit date:** 2026-12-04  
**Initial method:** read-only inspection of repository source and existing test source. The initial audit did not execute the app, database, tests, or external Wakandi system. See the implementation verification update below for work performed after that static pass.  
**Purpose:** replace stale generic implementation assumptions with file-backed observations before implementation planning.

## Status key

- **Present in source** means the code path or persisted field exists in the inspected checkout. It does not mean runtime behavior passed.
- **Partial** means a meaningful path exists but its scope or connected downstream behavior is incomplete.
- **Missing/blocked** means the inspected local schema/service explicitly lacks the capability or rejects it.
- **Unknown** means the inspection did not establish the behavior.

## Operational flow findings

| Stage | Static evidence | Finding | Gate / gap |
|---|---|---|---|
| Member and group registration | `backend/Access/ClientService.cs`; client endpoints in `backend/Program.cs`; membership policy endpoints around `/api/settings/membership-policies` | Persistence and institution/branch-scoped service paths exist. | Runtime persistence and browser journey were not verified. Regulatory form/KYC requirements remain scope-dependent. |
| Loan application | `/api/access/loan-applications` routes in `backend/Program.cs`; `LoanApplication` model and endpoint tests | Create/list/update/status routes exist. | Static path is not a completed maker-checker policy audit. Confirm status guards, approval authority and required application fields against GN 675 and approved product policy. |
| Approved application to loan account | `/api/access/loan-applications/{id}/loan-account` route and `backend/Access/LoanAccountService.cs`; `backend.tests/CatalogAndSavingsEndpointTests.cs` | Account conversion path exists and links the originating application. A source test asserts repeated conversion returns the linked account. Test was not run in this audit. | Source test presence is not runtime evidence. Confirm current UI transition and actual persisted instance separately. |
| Loan schedule | `backend/Access/LoanScheduleCalculator.cs`; `backend/Access/LoanAccount.cs`; migration `20261201134536_AddLoanScheduleAndTransactionLinkage.cs`; migration `20261204144824_AddLoanInterestPeriods.cs`; `/api/access/loan-accounts/{id}/schedule` | `LoanScheduleInstallment` is persisted. `BuildSchedule` supports saved Day, Week and Month tenure cadence and separate product rate type/period fields. A new loan account copies terms from its product; missing rate periods block account creation. The owner-confirmed convention includes disbursement and due dates in accrual, applies principal changes the next date, and rounds each calendar month's cumulative exact interest once half away from zero. The schedule read API and Loan Details schedule table are branch-scoped. | Year-period day-count basis, grace periods, alternative methods, automated accrual scheduling and schedule revisions remain unsupported. Manual, posted-interest accrual is implemented in Slice 5. The migration has not been applied to a database; runtime product terms were not inspected. |
| Disbursement | `/api/transactions` plus `LoanPostingInput`; `TransactionPostingService.ValidateLoanPostingAsync` and `ApplyLoanPostingAsync` | The transaction request carries the loan account ID and operation. Validation checks approved application linkage, principal cap, single-tranche limitation, fee snapshot and posting components. Approval increases disbursed principal, updates balance/status, persists schedule rows and records an audit event. An isolated integration test verifies disbursement, schedule persistence, repayment, journal entries and maker-checker behavior. | Extra configured product charges are explicitly rejected until posting mappings are supported. Multiple disbursement requests are rejected pending schedule revision. Live database migrations and runtime posting were not executed. |
| Maker-checker and journal posting | `TransactionPostingService.ApproveAsync`; `/api/transactions/{id}/submit`, `/approve`, `/reject`, `/reverse` | Source enforces maker cannot approve own transaction; approval writes journal entries and updates ledger balances in a relational transaction boundary. The isolated suite passes its synthetic loan transaction integration test. | Broader failure-injection and concurrency testing remain. No live database operation was run. |
| Repayment quote and posting | `/api/transactions/loan-repayment-quote`; `LoanScheduleCalculator.AllocateRepayment`; `TransactionPostingService` | Quote uses saved due installments through selected value date and the loan's saved repayment strategy. The parser recognizes comma and `and` separators. Posting validates components against the quote and applies schedule, loan-balance, journal, and audit changes in one database transaction on maker-checker approval. Isolated synthetic integration tests cover ordinary repayment, late partial repayment, checker approval, and curing arrears. | Non-zero charges/penalties, overpayment, early settlement, and unsupported allocation cases remain fail-closed. Runtime behavior against the user's database was not exercised. |
| Close / restructure / write-off / recovery | `LoanRegulatoryClassificationService`; `/api/settings/loan-provisioning`; `TransactionPostingService` | The initial static pass found a readiness-only report and no posting workflows. This finding is historical and is superseded by the owner-authorized Slice 5 implementation update below. | Restructuring and non-principal recovery remain unsupported. Runtime applicability/configuration still needs verification; approvals are not pending. |
| Accounting reconciliation | `/api/accounting/journal-lines`, `/api/accounting/reconciliation`; `TransactionPostingService` | Initial static pass found ledger/journal comparison. Slice 6 now also reconciles loan subledgers to posted journal components and surfaces loan movement in the dashboard. | Approved tolerances/opening balance rules are not reproduced in this package copy; read them from the intended runtime configuration. Bank/teller reconciliation is a separate remaining technical workflow. |
| Dashboard reports | `backend/Reporting/DashboardReports.cs` | The initial static findings on unavailable PAR/repayment charts and the full-balance arrears metric are historical and superseded by the implementation update below. Loan PAR and arrears now derive from persisted schedule rows; loan movement derives from posted linked disbursement/repayment transactions. | Loan loss ratios, guarantor exposure, churn, savings/share balances, and some other dashboard sources remain unimplemented or unavailable. Open loans missing schedules make PAR/arrears explicitly unavailable. |
| Arrears / active-loan reports | `/api/access/loan-arrears`; `LoanDelinquencyService`; `src/accounts/LoanArrearsReportPage.tsx` | The as-of report derives DPD and aging buckets from persisted schedule rows, saved grace/NPA thresholds, and configured holidays; it returns overdue scheduled principal and interest and identifies missing schedules separately. Account list/detail expose dynamically derived operational status. | This is operational delinquency, not a legal/regulatory NPA decision. It excludes unmodeled charges and penalties. Accounts missing schedules are surfaced as missing; no zero arrears are fabricated. `LoanOutstandingReportPage` still needs separate reconciliation. |

## Source-shape details relevant to implementation

### Disbursement component convention observed in code

The request validator expects a **debit** `Principal` line equal to gross disbursed principal, a **credit** `Cash` line equal to net cash paid, and a **credit** `ManagementFee` line equal to the saved fee. The fee line must target the income ledger stored on the loan account. This records the software's current contract only; it is not a statutory or auditor-approved journal map. The approved chart remains the institution's authoritative chart and must be supplied before account-code mapping.

### Repayment component convention observed in code

The request validator expects a **debit** `Cash` line for the amount received and credit components for principal, interest, charges and penalties matching the schedule allocation. The current allocator supports saved-strategy principal and interest only. Delinquent accounts may repay; the quote and approval paths recalculate applicable schedule allocation and approval updates the loan/schedule/journal atomically. Non-zero charges or penalties, overpayments, and early settlement remain unsupported and are rejected without posting.

### Role and permission state

`backend/Seeding/ConfigurationSeedData.cs` contains 17 default Identity role names. It does not include the previously shown “Local development super admin” role. `ConfigurationSeeder.SeedRolesAsync` defers role seeding when any roles already exist and does not update existing roles. Role grants are stored separately in `RoleAccessGrants`; `RoleManagementService` lists institution-specific grants. Therefore a role-name list cannot be treated as the effective permission matrix. Inspect the current per-institution grant rows through an authorized read-only environment before making a claim about active grants.

## Existing test-source inventory (not executed)

Static search found dedicated source files including `LoanDisbursementEndpointTests.cs`, `LoanDisbursementReportTests.cs`, `TransactionEndpointTests.cs`, `LoanChargeSnapshotTests.cs`, `DashboardReportsTests.cs`, and `CatalogAndSavingsEndpointTests.cs`. `TransactionEndpointTests.cs` contains source cases for loan posting, schedule creation, quote and repayment status. These are test-source observations only: no test outcome, current database migration state, browser behavior, or deployed process behavior is asserted.

## What this audit changes in the research conclusions

Older package text describing missing persisted schedules or a missing loan-account ID on transaction requests is stale for this checkout: the model/migration/request now include schedule persistence and loan linkage. The loan-servicing workflow remains partial because charge posting, arrears, excess payments, other cadence types, servicing events and related report measures remain unsupported or unverified. Dashboard gaps are explicitly enumerated above.

## Implementation and verification update (2026-12-04)

After the initial static audit, the repayment schedule slice was implemented and verified:

- Product and loan account models now preserve the interest rate period separately from Fixed/Variable rate type. New accounts copy the saved product terms and fail closed if a supported period/method is absent or the application terms do not match the product.
- Schedule generation supports explicit Day, Week and Month rate periods and Day, Week and Month tenure cadence. Unsupported yearly day-count treatment, positive grace periods, variable rates, fixed-yearly-interest mode and unsupported methods are rejected before posting.
- Repayment strategy parsing recognizes both comma-separated and `and`-joined components. Charges, penalties, arrears and excess payments remain blocked where the current posting model cannot safely allocate them.
- Loan Details now fetches persisted installment rows through a new branch-scoped read endpoint and displays due date, principal/interest due and paid, total due, and remaining amounts. Detail and schedule reads return not-found outside the caller's institution/branch scope.
- A migration adds the saved rate-period columns but was not applied to any database during this work.
- Validation: all 217 backend tests passed in an isolated temporary copy; `npm run lint` passed; the frontend production build passed. The isolated test restore emitted NU1900 because the NuGet vulnerability index was unreachable, and compilation showed existing nullable warnings in UserManagementService and UserInvitationService. The build reports the existing large-chunk warning.
- No running API was restarted, no live database was read or changed, and no product terms or user data were edited. Source/test verification does not establish that the running process has loaded the new API or applied the migration.

This completes only the explicit-rate-period, schedule, principal/interest allocation and loan-detail visibility slice. It does not complete regulatory profile applicability, auditor-approved COA event mappings, actual monthly accrual posting, provisioning/write-off/recovery, full reconciliation/report alignment, or production compliance review.

### Slice 3 follow-up (2026-12-04)

- Owner decision `OD-008` confirms interest-date inclusion (disbursement and due/repayment date accrue; principal reduction starts the next date) and once-per-calendar-month rounding of exact interest to minor units, midpoint away from zero.
- `LoanScheduleCalculator.BuildSchedule` now calculates on that date basis and allocates monthly rounded interest across installments. The focused `LoanScheduleCalculatorTests` run passed 25 tests. The direct-account-creation guard endpoint test passed (1/1), and the backend suite passed (229/229) after the change.
- Raw `POST /api/access/loan-accounts` rejects direct loan-account payloads. `PUT` balance/status changes and `DELETE` are also blocked; the loan state page is now read-only. Loan accounts must use the approved-application conversion route, which validates and snapshots saved product terms. The raw persistence and mutation methods were removed. Tests verify these bypass attempts do not change the stored account.
- Static review confirms schedule rows are projected dues, not actual monthly accrued-interest events. There is still no monthly accrual persistence/job/journal posting workflow.

### Slices 4 and 5 follow-up (2026-12-04)

- `LoanDelinquencyService` derives operational DPD, aging buckets, oldest overdue date, overdue scheduled principal/interest, and a saved-threshold flag from persisted schedules, saved product terms, and applicable configured holidays. It does not declare legal NPA status or include unsupported charges/penalties.
- `GET /api/access/loan-arrears` is permission-checked and institution/branch-scoped. The UI accepts an as-of date and shows missing schedule state distinctly; account list/detail dynamically derive current overdue status without persisting a regulatory classification.
- Repayments are no longer blocked solely because the account is delinquent. Maker-checker approval recalculates schedule allocations and updates installment paid amounts, loan balance/status/DPD, journal entries, and audit data in the existing transaction boundary. Integration tests cover late partial payment and subsequent cure.
- Optimistic concurrency maps the loan row to PostgreSQL `xmin`. Migration `20261204190000_AddLoanAccountOptimisticConcurrency` intentionally contains no physical DDL; the generated migration script only records migration history. It must be applied by the next normal API migration run; no service was restarted for this implementation.
- Verification in isolated test fixtures: full backend suite 244/244 passed; frontend lint and production build passed. These synthetic isolated tests do not assert local live-database records or runtime deployment. The .NET API whitespace verifier passed. The test-project verifier reports many existing formatting findings across the project, including CRLF/LF style differences; no whole-project formatter was applied.
- No live database was read or changed, no service was started or restarted, and no product/member/account data was edited. Browser visual verification was not available because the Linux-hosted services were not controlled from this environment.

This closes the operational arrears-classification and delinquent-repayment implementation slices for supported principal/interest cases. Remaining limitations include charges/penalties, excess payments, early settlement, monthly accrual posting, financial provisioning, write-off/recovery workflows, and report/reconciliation alignment.
- Validation after these guards: 229 backend tests passed; the frontend linter checked 252 files with no warnings/errors; `git diff --check` passed. Existing unrelated nullable-reference warnings remain in UserManagementService and UserInvitationService.
- No live DB migration was applied, and saved product terms were not inspected: the API/UI/PostgreSQL endpoints are currently unavailable in this environment. Recheck from the intended Linux development environment before applying migrations or reporting product settings.

### Initial Slice 5 readiness baseline (historical; superseded by the owner-authorized update below)

- `LoanRegulatoryClassificationService` derives Mainland Tier 3 SACCOS aging from unpaid persisted schedule amounts as of the requested date. It reports the GN 675 category, minimum non-current classification rate, the 90-day non-accrual threshold, and the more-than-one-year age condition. The result is not an accounting provision amount and does not trigger a loan status or journal mutation.
- `GET /api/settings/loan-provisioning` and the Settings > Products > Loan Provisioning report are branch-scoped and require `settings.product.view`. Regulatory categories/rates remain null until the institution profile and current applicable loan rules are independently verified. Schedules missing from source data are reported distinctly rather than treated as zero exposure.
- The report intentionally returns no provision amount because the regulation text reviewed does not establish the institution's provision measurement base, the applicable accounting framework may differ, and Finance/auditor event-to-ledger treatment is not verified. No provision journal, non-accrual reversal, write-off, or recovery transaction is posted by this slice.
- GN 675 Reg 43 describes mandatory write-off conditions including loans more than one year delinquent, subject to its stated conditions and lending policy; written-off loans remain subject to collection. Reg 79 requires 14 days' written notice before recovery. The current system has no approved lending-policy workflow or evidence-backed notice tracking, so those actions remain disabled.
- Official source reviewed: [Bank of Tanzania GN 675 (2019)](https://www.bot.go.tz/Publications/Acts,%20Regulations,%20Circulars,%20Guidelines/Regulations/en/2020031803513151.pdf), Regulations 2, 39-43 and 79. Applicability is not inferred from the product's intended Tier 3 target; current institution licence/tier, delegated supervisor and subsequent directions still require evidence and independent verification.
- Isolated test fixtures cover category boundaries, overdue schedule selection, age threshold, non-accrual threshold, unverified applicability and the absence of a computed provision amount. These fixtures are not live account data. Live DB, product terms and runtime UI were not inspected or changed.
- Verification after this follow-up: backend suite passed 258/258; frontend lint passed (253 files); production build passed with the existing large-chunk warning; `git diff --check` passed. No API restart or database migration was performed.
- Remaining inputs before financial operations can be enabled: verified current licence/tier/supervisor and applicable directions; approved lending policy and write-off/recovery authority; Finance/auditor-approved provision base, accounting framework and journal accounts/event treatment; and an inventory of actual saved product terms. Recheck test totals and frontend build status in the implementation session before treating source as deployed.

## Next evidence gates

1. In the intended Linux environment, confirm the schedule/servicing migrations are applied and inspect actual persisted product terms before enabling real disbursement, accrual, provision or recovery operations. No live database was inspected in this implementation pass.
2. Read the saved product schedule, allocation, fees, settlement, arrears and rounding settings under owner decision `OD-003`; compare each with the applicable current legal regime and block missing/unsupported terms. This is a configuration inventory, not an approval request.
3. Preserve and use the owner-confirmed existing COA and saved mappings. Read active ledger IDs, tax/inter-branch mappings, and transaction-event treatment from the runtime, then verify these paths use those values. Do not infer GL codes from group names or ask for already-granted approval.
4. Continue integrating remaining reports: retrieve savings/share balances and their approved GL mapping; implement loss ratios only where posted event history supports a complete denominator; implement guarantor exposure and member churn from their actual persisted relations/activity history.
5. Obtain the current TCDC 2024 handbook/off-site form files or written TCDC confirmation before implementing current field layouts or deadlines.
6. Mainland jurisdiction is owner-confirmed and Tier 3 SACCOS is the existing specification's primary design target. Confirm the operator's actual legal form, tier/licence, delegated supervisor, and applicable accounting framework with the institution and qualified counsel/auditor before production compliance decisions.

## Owner authorization and implementation update (2026-12-04)

The system owner clarified that Management, Finance, and the relevant institutional stakeholders have already approved the institution's configurations and business rules, including the COA, tax and inter-branch mappings, loan classification, interest, provisioning, write-off, recovery, and accounting treatment. Earlier lines in this audit that say these approvals are pending or require the owner to approve them again are superseded. The implementation uses the existing COA and saved provisioning criteria; it does not seed replacement ledgers or invent product terms.

### Slice 5: arrears, provisions, non-accrual, write-off, and recovery

- Implemented in `LoanDelinquencyService`, `LoanRegulatoryClassificationService`, `LoanProvisioningRuleService`, `TransactionPostingService`, `/api/access/loan-accounts/{id}/recovery-notices`, and the teller/loan-detail UI. Arrears and classification derive from saved schedules as of the transaction/report date. A provisioning rule stores the approved measurement basis, category/rates, and references to existing institution COA liability, expense, and recovery-income ledgers. Provision and release calculate the target from scheduled principal outstanding and the matched saved criterion; maker-checker posting changes provision subledger and journal together.
- Non-accrual transfers previously recognized accrued interest by reversing Interest against Interest Receivable at the saved applicable threshold. Restore requires regularization and reverses the suspense transfer. Write-off requires the saved product rule, the supported more-than-one-year condition, and complete outstanding principal; it consumes existing provision and posts any uncovered amount to the configured expense ledger. Recovery requires a recorded notice, expiry of the 14-day period, a written-off loan, and the existing configured recovery-income ledger. These actions preserve audit events and update loan state in the posting transaction.
- The UI exposes the exception posting operations and permits recording a recovery notice with delivery method and evidence reference. Staff must record a notice after it has actually been issued; the UI does not send legal notice itself.
- A focused integration scenario covers disbursement, repayment, accrual, non-accrual suspense, provision-backed write-off, notice gating, recovery, and reconciliation. Test data is isolated and is not represented as institution data.
- The endpoint's `provisionAmountMinorUnits` is the **booked provision balance**, not a forecast target. A zero balance with no selected rule is reported as zero with an explicit status; missing operational data is not falsely reported as an applied provision.
- Loan dashboard `loanParSummary`, `riskSnapshotParBuckets`, and `portfolioAtRisk` now use persisted installment due/paid balances as of the report date, configured grace/holiday treatment, distinct member/loan counts, principal exposure per bucket, portfolio-denominator percentages, and scheduled overdue principal plus interest. Open loans without schedules leave PAR explicitly unavailable.
- `loanTransactionsAmount` now derives from linked, posted, unreversed disbursement and repayment transactions grouped by value date; disbursement uses posted principal and repayment uses the amount received. Pending, rejected, reversed, and unrelated entries are excluded. Product, member-type, branch, and date scopes flow through linked loan/member records.

### Slice 6: accounting and loan reconciliation

- `/api/accounting/reconciliation` now compares loan principal net of write-off, provision liability, accrued interest receivable, written-off principal, and post-write-off recovery subledgers with posted journal components and exposes each variance plus an overall reconciliation flag. The UI shows each dimension separately. The focused integration scenario asserts zero variance for every dimension.
- Loans dashboard loss ratios now use posted loan-linked disbursement, repayment, write-off and recovery events. Average principal is time-weighted from daily closing balances reconstructed by value date; event totals and current principal must reconcile to the loan subledger. The default window is rolling 12 months, selected dates override it, and shorter periods annualize by elapsed calendar months. Missing history, a subledger mismatch, or a zero average balance is surfaced as unavailable with a reason.
- This is a loan subledger-to-journal control, with schedule-derived PAR, posted loan movement, and loan loss ratios integrated into the dashboard. It does not yet complete the separate bank statement, teller cash, savings/share, branch consolidation, regulatory return, guarantor exposure, churn, or all-dashboard report reconciliations catalogued in `reconciliation-rules.md` and `report-query-catalogue.md`.

### Verification and environment boundary

- Source/build checks are run in this checkout. A successful isolated test does not establish that the Linux API loaded this code, that its migrations were applied, or that runtime COA/product/provisioning records match the approved configuration.
- The Windows environment checked for local listeners on API port 5042, PostgreSQL port 55440, and frontend port 5173; none were listening. No service was started, no production or development database was changed, and no live migration was applied in this pass.
- Ten migration files dated 2026-12-04 are present in this checkout, including `20261204195031_AddLoanRecoveryWorkflow`. Their application state in the Linux database is unknown because no local API or PostgreSQL listener was available to inspect. Check migration history there and apply only migrations that are actually pending through the normal process.
- Remaining work is technical, not an approval request: apply/check pending migrations in Linux; read the persisted COA and product provisioning rules; verify the actual selected ledgers and institution applicability facts; then run the same maker-checker scenario against authorized development data and continue the unimplemented non-loan reconciliation/report dimensions. Restructuring and non-principal recovery (such as interest recovery) are not represented as implemented by this slice.
- Final source verification after the loss-ratio addition: backend suite 269/269 passed; frontend lint checked 255 files with no warnings/errors; frontend production build passed with the existing large-chunk warning; `git diff --check` passed. The backend build retains two existing nullable-reference warnings in `UserManagementService` and `UserInvitationService`. These are source/test results only; no Linux runtime, live database, or migration application is claimed.


---

## AIMSCAMS Enterprise � Implementation Update (2026-12-10)

### Loan module (Phase 1-3 of Fineract sync plan)

| Feature | Status | Backend | Frontend |
|---|---|---|---|
| Status model & transitions | ? Complete | LoanStatus enum + validator + endpoint | Badge + action buttons |
| Repayment allocation | ? Strong | LoanScheduleCalculator.AllocateRepayment | Repayments tab |
| Interest recalculation | ? Complete | Service + trigger in posting | Schedule tab |
| Charge waiver/reversal | ? Complete | waive/reverse/pay endpoints | Charges tab with actions |
| Charge settlement tracking | ? Complete | DueDate + Status + AmountPaid | Charges tab columns |
| Guarantor fund blocking | ? Complete | Block on add, release on delete/amend | Release + Amend buttons |
| Collateral management | ? Complete | CRUD + release endpoints | Add/Release/Delete UI |
| Disbursement tranches | ? Complete | GET/POST endpoints | Display in Summary |
| Standing instructions | ? Complete | CRUD + execution service + scheduler | Display in Summary |
| Schedule revisions | ? Complete | GET/POST endpoints + snapshot | Save + list in Schedule tab |
| Officer assignment history | ? Complete | GET/POST endpoints | Display in Summary |
| Write-off & recovery | ? Complete | Posting + recovery notices | Wired to write-off page |

### Universal document viewer
- Reusable RecordViewer with PDF/Word/Excel/CSV/images/text support
- Toolbar: Print, Save, page nav, zoom, fit modes, search, thumbnails, rotate, fullscreen
- Backend: document integrity, versioning, checksums, audit

### Shared UI component
- `DetailSections` component created and applied to 8+ screens
- Fixed 6/4/2-column responsive grid, uniform cell sizes, nowrap labels

### Tests
- Backend: 348 tests passing
- Frontend: 316 tests passing (last full run)
- No regressions after all changes

### Remaining
- Frontend wiring: guarantor amend modal (done), disbursement tranche management (done), schedule revision selector (done)
- Documentation: financial-rules.md updated, owner-decisions.md updated
- Phase 5: per-screen QA, reconciliation check, performance, security review

## Phase 0 evidence update - 2026-12-11

This update supersedes historical completion or test-count claims above where they conflict with current evidence. It records a Phase 0 baseline only; no financial implementation or live business-data mutation was performed.

- Checkout: branch `codex/aimscams-ui-redesign`, HEAD `645e38d`. The working tree already contained 21 modified/untracked paths before this documentation update; all were preserved. The current parity matrix is `aimscams-regulatory-intelligence/11_FINERACT_PARITY_MATRIX.md`.
- Current read-only runtime check: API `/health/live` and `/health/ready` on port `5042` returned HTTP 200. Vite on port `5174` returned HTTP 200 and its `/api/auth/me` proxy returned expected unauthenticated HTTP 401. The visible browser renders the login page. No credentials were entered, so protected UI workflows were not inspected.
- The API process executes a Release DLL from `/home/atilio/aimscams-enterprise` (no Git metadata). Byte comparison verified matching tracked source for `backend/Program.cs`, `backend/Access/LoanScheduleCalculator.cs`, and `backend/Transactions/TransactionPostingService.cs`; this does not prove the complete API build matches HEAD. Vite is served from the tracked checkout at `/mnt/c/Users/atili/aimscams-enterprise`. Continue development in the tracked checkout only.
- The last read-only database snapshot earlier on 2026-12-11 identified `aimscams_enterprise_dev` on PostgreSQL port `55441`, 66 applied migrations through `20261210123850_RestoreLoanServicingSchema`, 39 COA groups and 94 active ledgers. It also found zero branches, no accounting/organization settings or tax mappings, no clients/policies/loan accounts/transactions/journals, and five active loan products missing interest-rate period and management-fee ledger. The later 14:35 health probe did not query the database again; treat those counts as the earlier snapshot, not refreshed evidence.
- The parity matrix now enumerates the main financial command families and identifies manual GL journal creation as missing from the inspected API routes. Source presence is explicitly separated from runtime proof. Fineract 1.14.0 and Mifos Web App 1.0.1 remain the pinned references; institutional decisions remain authoritative over generic Fineract defaults.
- Phase 0 remains open. Remaining acceptance work: finish exact per-event upstream resource/source/test cross-references; inspect the current effective database identity, complete COA ledger identities and saved product terms read-only; and verify authenticated UI/API flows using authentic configured records. Do not create synthetic institution or business records. No tests were run for this documentation-only update.
### Phase 0 runtime refresh - 2026-12-11 14:47 +03:00

A second read-only check supersedes the earlier note that the database had not been refreshed after the 14:35 health probe. The running API process configuration was read in memory; only the database name and port were reported. Read-only PostgreSQL queries confirmed `aimscams_enterprise_dev` on port `55441`, 66 applied migrations through `20261210123850_RestoreLoanServicingSchema`, 0 branches, 2 financial years (1 active/open), 39 COA groups, 94 active ledgers, and 4 cash-bank accounts. Accounting settings, organization settings, tax rates/components, clients, membership policies, loan applications, loan accounts, financial transactions, and journal entries each remain at zero rows. There are 5 active loan products; all 5 have no saved `InterestRatePeriod` and no `ManagementFeeLedgerId`. COA group categories remain mixed between `Asset` and `Assets`.

API health, Vite root, and unauthenticated API proxy checks remained HTTP 200, HTTP 200, and HTTP 401 respectively. All checks were read-only. No member-level records were queried, no business rows were changed, and no tests or financial operations were executed. The Phase 0 matrix records the current status and open gaps.
### Phase 0 source map refresh - 2026-12-11

Added a static UI-to-test inventory to `11_FINERACT_PARITY_MATRIX.md` for accounting/COA, transaction posting, loan setup/origination/disbursement/servicing, arrears/provisioning/write-off/recovery, savings/shares, imports/teller/inter-branch, and reporting/reconciliation. The map labels test files as source evidence only; no tests were run and no assertion or UI wiring is claimed as verified by this inventory. It also records that the inspected UI currently has a journal book view but no manual journal creation route was found in the inspected API route registration. Phase 0 remains open because exact command/API links and per-event contract details are incomplete, authenticated pages cannot be inspected without account data, and actual financial data is absent for reconciliation. The only edits in this update are this audit note and the parity matrix; existing source changes remain untouched.
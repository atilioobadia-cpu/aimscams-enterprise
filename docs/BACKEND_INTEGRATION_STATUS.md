# AIMSCAMS backend integration status

**Reviewed:** 24 November 2026  
**Scope:** Frontend routes and backend endpoints present in this checkout. This is a source-level inventory, not a claim that every workflow has been exercised against a live database.

## Current integration map

| Module / pages | Current backend coverage | Status |
| --- | --- | --- |
| Clients | `/api/clients` list, details, create (requires `clients.edit`) | Connected for current supported operations |
| Accounts: Applications | `/api/access/loan-applications` list, details, create, update, approve, reject | Connected; confirm workflow permissions and lifecycle against business rules |
| Accounts: Loans | `/api/access/loan-accounts` list, details, create, update, delete; `/api/loans` service routes also exist | Connected to existing models |
| Accounts: Savings | `/api/access/savings-accounts` list, details, create, update, delete | Connected to existing models |
| Settings: branches, users, roles, loan/savings products, charges, interest rates | Corresponding `/api/settings/...` endpoints exist | Connected where the page calls these endpoints |
| Settings: Products > Loan provisioning | No provisioning endpoint or persisted entity is present; the current workspace writes to browser `localStorage` | Not database-connected; records are local to the browser |
| Settings: general and accounting | Organisation and accounting reads; accounting configuration includes financial years, categories, cash/bank accounts, tax rates, and settings. Inter-branch ledger selection now has an institution-scoped update route and nullable persisted ledger reference | Partial; write support varies by setting; unit tests pass, while migration application and live database behavior remain unverified |
| Accounting: Chart of accounts | Group and ledger reads already existed. Added institution-scoped POST routes for group and ledger creation using existing database entities | Partial; update/delete, categories management, balances, and ledger statements need additional backend support |
| Reports: Client List | Uses `/api/clients`, with columns mapped only to persisted client fields and working status/client-type filters | Connected; export remains unavailable |
| Reports: Member Verification | Uses `/api/clients` and the stored KYC status; verifier identity and verification date are not stored | Partial; shows only persisted KYC fields |
| Reports: All Loan | Uses `/api/access/loan-accounts`; shows account, member, product, status, tenure, amount, balance, overdue days, and created date | Connected to current loan-account fields; export remains unavailable |
| Reports: Active Loan | Uses `/api/access/loan-accounts`; filters to the active lifecycle statuses documented in the source database mapping | Partial; uses saved fields only, without schedule-derived values |
| Reports: Loan Outstanding and Loan Arrears | Uses `/api/access/loan-accounts`; filters positive saved balances or persisted overdue-day counts | Partial; interest, repayment, charge, and arrears breakdowns are not stored |
| Reports: Pending Loan Applications | Uses `/api/access/loan-applications`; filters status, stage, and product from saved application fields | Connected; export remains unavailable |
| Reports: Savings account register | Uses `/api/access/savings-accounts`; member and product names are joined from existing client and savings-product endpoints; date, status, and product filters use persisted fields | Partial; current savings-account model does not store balances or history |
| Transactions: Teller, Online, All | No transaction journal/list/posting API or transaction entity is present in this backend route map | Not wired; current UI cannot persist financial transactions |
| Accounting: Entries and Ledger entries | No journal-entry or posting endpoints/entities are present | Not wired; avoid simulating successful postings |
| Accounting: Asset types and Fixed asset | No fixed-asset endpoints/entities are present | Not wired |
| Reports: Loan schedules/arrears, savings snapshots/policy limits, transactions, MSP, statements; Accounting reports | No corresponding report-query or export endpoints for the required calculations or source records | Not wired; do not infer schedules, historical balances, tax values, or postings |
| Operations: Requests, Messages, Run campaign, Active campaigns, Business account | No matching API endpoints/entities are present | Not wired |
| Import: Member, Account, Transaction | No import template, upload, validation, batch, or posting endpoints are present | Not wired |
| Settings: Policies, Auto debit, Services | No corresponding endpoints/entities are present | Not wired |
| Dashboard | Uses `/api/dashboard/reports` for supported member/loan summary values; the Overview, Members, and Loans views reuse the returned scope data | Connected for available summary data; collections, savings/share balances, defaults, and PAR remain unavailable until their source records and calculation rules exist |

## Chart of accounts change in progress

- The chart view now reads groups and ledgers from the existing accounting endpoints and displays hierarchy from the returned parent/group IDs.
- It avoids fabricated opening/closing balances and reports the missing ledger-statement service honestly.
- Add Group and Add Ledger dialogs use the shared compact AIMSCAMS modal treatment and submit to the new POST routes. Those dialogs were reviewed in the visible Chrome session; no records were submitted during the review.
- The backend service validates required fields, institution ownership, parent/group availability, and basic field lengths before saving.
- Frontend production build passed. Backend unit tests passed (122 tests); the new migration has not been applied to the local database, so live route and schema behavior remain unverified.

## Settings integration update

- The General Appearance page now displays the centrally managed AIMSCAMS palette; it no longer advertises browser-local theme controls that were not applied to the interface.
- Product creation dropdowns use the shared accessible popup control. The Add charge form now uses the common branded modal, backdrop, and footer.
- The Inter-branch ledger setting now reads its selected ledger ID from `AccountingSettings.InterBranchLedgerId` and saves through `PUT /api/accounting/settings/inter-branch-ledger`.
- The update service accepts a clear (`null`) value and validates any selected ledger as active and institution-owned before saving. It does not post transactions or change balances.
- Migration `20261124090000_AddInterBranchLedgerSetting` adds the nullable UUID field. Backend unit tests passed (122 tests); apply this migration before exercising the route against a database.
- Visible Chrome at `/settings/accounting-settings` showed the ledger selector populated from active COA records and the new institution-level persistence label. The selector was opened for review; no ledger was selected or saved.
- Policies, Auto debit, and Services still have no corresponding API/entity support; their list and create controls remain clearly unavailable rather than saving browser-only data.

## Dashboard review

- The duplicate Dashboard heading inside the summary panel was removed; the page now has one h1.
- Overview, Members, and Loans are keyboard-operable tabs with a linked content panel. The dashboard has no search or filter controls; it presents branch-scoped summary metrics and charts.
- Visible Chrome at `/dashboard` confirmed the three tabs and the available database-backed values. Unavailable funds-in/out, savings/share balances, default classifications, and PAR panels explain their missing data or unapproved calculation basis.
- The Overview, Members, and Loans tabs now use the reference ordering and metric/chart names. Loan source queries add amount-disbursed-by-product and application-count-by-stage series from persisted `Loan` and `LoanApplication.Stage` values. The Loans transaction chart remains a distinct disbursement-vs-repayment comparison and is unavailable until repayment transactions exist; it is not inferred from Funds In/Out.
- Local frontend typecheck and production build passed. Backend build and tests passed with the pinned SDK at `C:\Users\atili\.dotnet\dotnet.exe`; the running API was not restarted in this continuation, so do not mark the new dashboard series live until that verification is completed.
- The supplied TRA manual does not include a comparable analytics dashboard screen, so dashboard presentation is checked against AIMSCAMS tokens and the shared compact page/card patterns; dashboard parity with the PDF remains unscored.

## Safe integration sequence

1. Finish the frontend workflows that map cleanly to existing entities and routes; verify list, detail, and form behavior against the visible local app.
2. For missing financial or operational domains, agree the entity lifecycle, permissions, validation, audit trail, and posting rules before adding API/database schemas. In particular, do not invent transaction posting, balances, or import behavior from UI mockups.
3. Revisit each partial/unwired page when those domain contracts and backend routes are available, and mark the result only after live API behavior is confirmed.

## Verification notes

- After the approved dev-data cleanup, visible Chrome at `/dashboard` showed interactive Overview, Members, and Loans tabs; all available branch-scoped totals were zero, ready charts used `No activity to chart`, and metrics without a source/calculation rule remained explicitly unavailable. The Members view showed empty-state messages for the donut datasets because there were no records to chart.
- Visible Chrome at `http://127.0.0.1:4173/accounting/chart-of-accounts` showed database-backed COA hierarchy, the group and ledger dialogs, and the agreed footer/header pattern.
- Visible Chrome at `http://127.0.0.1:4173/reports/client/ClientList` showed records from `/api/clients`; selecting `GROUP` and running the report returned only the matching group record. S/N numbering and the 10-row default were visible.
- The Member Verification report is mapped to the persisted KYC status only. Verification date and verifier identity remain absent from the current client schema.
- The All Loan Report maps only values present on loan-account records; it does not claim schedule-derived interest, arrears, or disbursement details.
- In the current visible local session, `/api/access/loan-accounts` returned an empty list; the report displayed the empty state and left data-dependent filters unavailable.
- Pending loan application reporting uses only persisted application fields; loan schedule, group, branch, and verification audit details are not inferred.
- Loan Outstanding filters to saved positive balances; Loan Arrears filters to saved overdue-day counts. Neither report calculates repayment schedules or arrears components.
- The Savings account register reads only stored account fields, with member/product names resolved from their existing endpoints. Opening, closing, reserved, and historical balances are not in the savings-account model.
- Active Loan uses the source-mapped active statuses `DISBURSED`, `ACTIVE`, `DELINQUENT`, `NPA`, and `RESCHEDULED`; it does not infer schedule or repayment values.
- Visible Chrome review of Applications, Loans, and Savings showed S/N numbering and the 10-row default. Applications displayed its saved pending record; Loans and Savings returned empty lists in the local session. The loan application and savings account forms opened with the shared modal treatment; no record was submitted.
- Visible Chrome review covered the Requests, Messages/template, campaign, Business Account/add-funds, Member Import/upload, Policies, Auto debit, Services, and product form states. Unavailable operations are labeled; no files, funds, or records were submitted.
- The Import review was completed across `/import/member`, `/import/account`, and `/import/transaction`. Each route visibly uses the shared S/N column, custom search/status controls, 10-row default pagination, and a clear service-availability empty state. Upload actions open an explicit unavailable-service explanation; no file was selected or uploaded.
- `npm run lint` passed across 228 files, and `npm run build` passed on 24 November 2026. Vite emitted its existing large-chunk advisory (700.76 kB main JS before gzip).
- Backend unit tests were run with the pinned .NET SDK 10.0.404 and isolated temporary outputs: all 122 unit tests passed. This includes API tests for client creation requiring `clients.edit` and a client registration → loan application approval → persisted client/application report sources → dashboard total workflow in an isolated in-memory database. This workflow intentionally stops before disbursement because there is no transaction posting/ledger lifecycle. Compilation emitted two existing nullable-reference warnings in `UserManagementService.cs` and `UserInvitationService.cs`. The COA migration was not applied, and the GitHub Actions-only destructive PostgreSQL integration suites were not run locally.
- The initial full Playwright run was interrupted after 77 of 166 tests because route checks used stale titles/semantics. After aligning those expectations with the owner-directed PDF-led UI and completing the final CSS-only fixes, the targeted suite passed 42/42 and the earlier full suite passed 166/166 on desktop and mobile Chromium. A later synthetic policy-row test passed 2/2. Two subsequent parallel full runs each hit a different sub-pixel geometry assertion under load; both affected tests passed in isolation. Playwright workers were then set to one without changing any test or assertion, and the final serial full suite passed 168/168 with `TEST_EXIT=0`. No test was skipped, deleted, or weakened to obtain any result. Earlier failure artifacts remain superseded baseline evidence.

## Synthetic test-fixture cleanup

- Removed the 27 generic workspace seed fixtures, including the unused COA seed file. The affected workspaces now start empty when no persisted records exist.
- At app startup, generic workspace caches remove only the known fixture IDs (`<seed-prefix>-<number>`). Custom/local user-created IDs and API-backed records are preserved.
- A verified cleanup was performed only against the isolated local `aimscams_enterprise_dev` database after a pre-cleanup custom-format `pg_dump` backup was created under the protected local AIMSCAMS Enterprise backup folder.
- The cleanup removed 3 known sample clients (`REF-001`–`REF-003`), 1 linked sample loan application, 4 loan products marked with explicit Verify/Test/Demo/Sample/mwl0 markers, and 4 similarly marked savings products. The transaction asserted expected counts and absence of account/product references before commit.
- A read-only post-cleanup query verified `Clients=0`, `LoanApplications=0`, `LoanProducts=0`, and `SavingsProducts=0` in the isolated dev database. Remaining institution configuration and records without explicit test markers were preserved. No production database was targeted.
- A broader read-only marker scan found one AspNetUsers identity containing synthetic/test markers. It is referenced by two role assignments, twelve staff sessions, and a BootstrapRecords row with ON DELETE RESTRICT. The account was preserved because deleting or replacing it could affect the bootstrap administrator and login path; synthetic cleanup is therefore not complete for identity records and needs a safe bootstrap-account replacement plan.
- Dashboard active-client counts now match the documented case-insensitive `ACTIVE` status rule. Donut segments and line points expose keyboard focus and values; unsupported funds, savings/share, default, and PAR metrics continue to show documented unavailable states.
- The COA tree uses the supplied hierarchy pattern with a restrained hover state and the five requested columns. Opening/closing balance values remain unavailable until ledger balance APIs exist.


## Branch and product setup follow-up

- Branch names remain semantic buttons for keyboard and screen-reader access, but their visual treatment is now plain inline text rather than filled button controls. The branch details dialog uses an unboxed two-column label/value layout, with the schedule adapting to one column on narrow screens.
- Loan and savings product search now share an integrated full-width search control with a search icon and flexible input sizing. Loan provisioning no longer repeats its own page heading inside the Product setup tab.
- The product list routes use the existing `/api/settings/loan-products` and `/api/settings/savings-products` calls. Loan provisioning is still a browser-local workspace and is explicitly not synchronized to the database.
- Browser visual verification was blocked because the local preview redirected to Login. No credentials or data were entered. The targeted frontend lint and production build passed.

## System-wide integration audit status

- This checkout is **not fully connected to the backend**. The route inventory above is the current source-level coverage map; it does not claim end-to-end synchronization for every page.
- Backend route coverage includes clients, branch and institution configuration, product catalogs, role/user management, loan applications, loan and savings account records, COA groups/ledgers, selected accounting settings, and a limited dashboard/reporting data set.
- The frontend still contains browser-local `ResourceWorkspace` pages. The unmapped areas in the table above (transactions and posting, journal/ledger entries, fixed assets, operational requests and messaging, campaigns, business-account activity, imports, multiple report datasets, policies, auto debit, services, and provisioning) need domain APIs and persisted entities before they can synchronize.
- A production build and lint establish frontend integrity only. They do not establish runtime API connectivity or database synchronization. Live end-to-end verification remains pending for routes that require an authenticated session and a migrated database.



## Root causes and safe backend path

The remaining UI pages are not disconnected because of a frontend wiring omission: the corresponding backend domain models, routes, or approved workflows do not exist in this checkout. The replication records were checked before deciding whether to add them. A generic JSON/local-workspace endpoint would only persist mock-shaped payloads and would not provide domain validation, auditability, or financial integrity, so it is not used as a substitute.

| Page area | Cause found | Safe implementation path |
| --- | --- | --- |
| Teller, Online, All Transactions | No transaction entity, posting endpoint, ledger write path, idempotency boundary, or captured source lifecycle. See `docs/replication/A02_TRANSACTION_LIFECYCLE.md` and B-007/Q-009. | Obtain source examples and finance approval for states, maker-checker, debit/credit mapping, fees, reversals, balances, permissions, and audit events; then implement transactional posting and rejection-path tests. |
| Entries, Ledger entries, statements, accounting reports | COA is only partly supported; authoritative account hierarchy, opening/closing balances, financial-year/category/tax mappings, and journal rules have not been approved. See A-04 and Q-004/Q-009. | Approve the COA and period model, then add journal/ledger persistence and reporting projections from posted entries. Keep balances unavailable until then. |
| Asset types and Fixed assets | No fixed-asset entity or accepted acquisition, capitalization, depreciation, impairment, disposal, or audit rules were found. | Define and approve those accounting policies before adding the asset schema, service, and reports. |
| Requests | No request entity, request kinds, state transitions, approver authority, or branch-scope rules exist in the API. | Approve request types, allowed transitions, role grants, branch visibility, and audit requirements; implement the request lifecycle and tests. |
| Messages, campaigns | No persisted templates/campaigns, delivery log, consent model, provider adapter, or production provider configuration is available. See A-05. | Approve message types, consent/opt-out behavior, provider/sender, delivery states, and cost handling; persist drafts first, and enable sending only through a configured provider. |
| Business account | No persisted business-account balance/statement service or underlying posting model exists. | Define the account ownership, balance source, ledger mapping, statement scope, and posting/audit rules, then read balances from that ledger source. |
| Member, account, transaction imports | No batch or file-processing API exists; source format, duplicate/idempotency, validation, partial failure, and commit semantics are unknown. See A-06/Q-005. | Approve templates and batch semantics, then implement staged upload, validation preview, explicit commit, idempotency, and audit history. Keep transaction import read-only meanwhile. |
| Savings, transaction, MSP, statement, and accounting report datasets | Required balances, schedules, source transactions, taxonomy, or formula definitions are absent or unapproved. | Map each report to authoritative persisted fields and owner-approved formulas; publish only reports whose source and calculation can be tested. |
| Policies, Auto debit, loan provisioning | No persisted rule/mandate entities or lifecycle exist. Auto debit can move funds; provisioning and PAR classifications affect financial reporting. | Approve the policy schemas, member mandate/consent, execution/cancellation controls, provisioning categories, and calculation basis before implementing APIs or scheduled work. |
| Services | No provider registry or credential lifecycle exists; provider secrets/configuration are not represented. | Define provider interfaces and secret-management/rotation requirements; store only non-secret provider metadata in the application database. |

This audit leaves no safe posting or approval endpoint to connect on the frontend. The dashboard and existing client, account, configuration, COA group/ledger, and supported report routes remain wired to their current APIs. The blocked modules above stay visibly unavailable rather than reporting false synchronization.


## Dashboard and COA visual follow-up

- Dashboard source remains connected to `GET /api/dashboard/reports`; the layout change did not add synthetic values or alter report calculations. The no-records note, redundant subtitle, minor-unit developer note, and schema explanations were removed from the page. The API continues to provide metric values; disbursed amounts are formatted as TZS for display without changing report calculations.
- Empty and unsupported chart panels now use compact status treatment, with the underlying data gaps retained in `docs/discovery/dashboard-data-gaps.md`. Available line and donut charts remain interactive and data-backed.
- COA retains the existing groups/ledgers API and the five requested columns. Row and label hover highlighting were removed; expanded groups now show subtle hierarchy connector lines. This is a presentation update and does not create ledger balance or statement APIs.
- System integration coverage was rechecked against source API route literals. Pages whose backend domain routes/entities are absent remain listed as not wired above; the local-only `ResourceWorkspace` pages have not been misrepresented as database-connected.

## SMTP invitation resend — verified send and startup follow-up

- Status: **SMTP delivery verified for one resend; startup configuration follow-up remains pending.** The user reported HTTP 204 after switching to the correct user-scope SMTP password. The server was reachable and accepted STARTTLS on port 587.
- Root cause: a wrong process-scope `Email__Password` overrode the correct user-scope value in `tools/start-enterprise-api.ps1`. The failed attempt was SMTP authentication, categorized as `authentication` / `smtp-authentication-failed` after the MailKit exception mapping was corrected.
- Safeguards: failed resends preserve previous pending invitation tokens; diagnostics log only a sanitized category and detail. Do not store SMTP passwords in this document.
- Pending operational action: update the process-scope `Email__Password` to the correct value or remove that override so startup reads the user-scope value, then restart the API. The successful resend verifies delivery for that attempt; do not claim future restarts are fixed until the environment mismatch is cleared.

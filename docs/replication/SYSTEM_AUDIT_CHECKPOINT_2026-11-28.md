# System audit checkpoint — 2026-11-28

This is a current-turn checkpoint for the owner-directed system audit. It
supersedes older source-level integration statements only where explicitly
noted below; it is not a final acceptance report.

## Runtime and verification

- The visible in-app browser loaded `http://127.0.0.1:4173/access` and its
  accessibility tree showed the sign-in form. Direct terminal requests to the
  same UI URL timed out during this checkpoint, so browser-tab availability is
  confirmed but stable frontend server reachability from the shell is not.
  The local API `/health/live` and `/health/ready` endpoints both returned
  HTTP 200 (`Healthy`).
- The API is connected to a newly initialized, isolated PostgreSQL development
  database on loopback port 55441. It contains schema/migrations but no staff
  account or production/user data. Browser sign-in and database-backed UI
  workflows were therefore not exercised in this session.
- Backend tests after the dashboard defaults change: 168 passed, 0 failed,
  0 skipped. The focused dashboard-report tests passed 4/4 after the final edit.
- Frontend lint passed across 245 files; TypeScript typecheck passed; production
  build passed and emitted the locally bundled Nunito fonts. Vite reports the
  existing large JavaScript chunk advisory (841.73 kB minified).
- `npm audit --audit-level=high` reported 0 vulnerabilities.
- The desktop holiday-calendar and policy-row-editor tests each printed a pass,
  but the Playwright process stalled after the last test and was interrupted
  before its summary/clean exit. They are recorded as test assertions passing,
  not as a completed Playwright run.

## Current backend wiring found in source

- Clients have list/detail/create endpoints and registration options. The
  registration-options endpoint depends on approved membership-policy and
  branch records in the institution.
- Loan applications, loan accounts, savings accounts, loan/savings products,
  charges, interest rates, users, roles, branches and selected accounting
  settings have API-backed routes in this checkout.
- Transactions now have persisted draft/submit/approve/reject/reverse flows,
  journal lines, reconciliation and transaction-import endpoints. This is a
  newer state than the older `BACKEND_INTEGRATION_STATUS.md` table that says
  transactions are not wired; that older statement must not be used as the
  current status.
- Policies and holidays have basic database entities and endpoints. Their
  presence does not mean all the policy form's controls are persisted.
- The dashboard reads the report endpoint. The owner supplied metric semantics
  in this conversation; the historic B-004 classification that asks for those
  definitions is stale for that specific decision and needs reconciliation.
- The default-by-product dashboard chart and the defaults column in Loan
  Product Insights have now been connected to loan-account status and DPD
  records using the owner-approved rule (Defaulted, Written Off, NPL, or more
  than 90 DPD). Both views aggregate the same scoped loan-account rows once,
  group by product, and their default totals reconcile. Product counts and
  average period in Loan Product Insights now also come from those account
  rows (`Tenure` for average period).
- The default test covers all three approved statuses, 90 versus 91 DPD, a
  status-plus-DPD overlap counted once, a nondefault account, multiple
  products, an empty dataset, and a default account outside the granted
  branch. The added case has no corresponding `Loan` rows, proving that these
  dashboard surfaces use persisted `LoanAccount` records rather than joining
  or counting a second loan source.
- .NET SDK 10.0.404 is installed at `C:\Users\atili\.dotnet\sdk`, matching
  `global.json` and CI. The system `dotnet` host did not discover that
  user-local SDK until `DOTNET_ROOT` was set. Backend test/build execution then
  succeeded. A Release build succeeded to an isolated output directory so the
  running local API's locked Release binaries did not need to be replaced.
- Added `backend.dashboard-default.integration`, guarded to accept only the
  disposable local database `aimscams_enterprise_dev` on loopback port 55441
  with the local `postgres` test operator, and to refuse CI/other databases.
  It creates a uniquely named schema, migrates and seeds synthetic branch,
  user-grant, client and loan-account rows there, checks product/chart/table
  counts through the real PostgreSQL provider, then drops only its own schema.
  Run result: **PASS** — 6 in-scope accounts, 4 defaults; chart/table totals
  reconcile and the other-branch default is excluded. A follow-up catalog
  query found 0 leftover matching schemas. No records were added to the
  application database's default schema.
- The two touched C# files pass `dotnet format whitespace` folder-mode
  verification. Project-mode formatter invocation is blocked by a Windows
  named-pipe permission error in this environment.
- The authenticated dashboard browser test and screenshot were not completed.
  The visible browser is signed out; there is no test staff identity, and
  bypassing sign-in OTP/MFA or using a fabricated identity header would violate
  the owner's verification constraints.

## Confirmed gaps from source inspection

- Membership policy editing exposes disabled, unsaved controls for group
  settings, minors, mandatory savings/shares, fees, deactivate/exit and credit
  product mapping. The current entity/input contract does not persist these
  values. Credit policy stores its content as unvalidated JSON, so displayed
  fields are not enforced as valid lending or accounting rules.
- The Add Client and Add Group flows contain unavailable manager and group
  type/frequency options. They need either real lookup APIs or removal from the
  supported flow; they must not appear as selectable data when no source exists.
- Auto-debit, loan provisioning, fixed-asset management, messaging/campaign
  services and business-account movements still show unavailable or
  browser-local behavior. They are not end-to-end database-backed workflows.
- Several report pages remain source/data dependent; empty data must be
  distinguished from unsupported calculations. Source inspection finds report
  endpoints configured for Active Loan, All Loan, Loan Arrears, Loan
  Outstanding, Client List, Member Verification, Pending Loan Applications,
  Savings, Journal Book and Reconciliation. Other report pages have no
  `dataEndpoint` configured in `ReportPage` and therefore cannot return live
  rows. The configured pages currently filter the fetched response in the
  browser; their source-data coverage and calculations still need validation.
  No transaction, repayment, disbursement or report result was generated by
  this checkpoint.
- The fresh local database has no authenticated staff identity, so current
  visible UI review stops at the sign-in screen. No credentials were entered.

## Work still required before end-to-end acceptance

1. Reconcile the route/page inventory with the current rendered components and
   real API contracts, including all report children and settings pages.
2. Resolve the owner decisions and obtain source configuration listed in the
   open-question request for this turn. Dashboard metric semantics are already
   supplied and should be carried forward as decided.
3. Complete policy schemas/endpoints and backend-backed lookups before
   registering test clients or creating loan records.
4. Seed only approved synthetic development configuration and a disposable
   test identity in an isolated database; then visibly exercise registration,
   application, approval, disbursement, repayment, accounting and reports.
5. Re-run the UI suite with a clean Playwright process exit and record the
   actual run summary; keep production and user data out of that test.

## Loan default insights work package — OPEN

- **Implemented:** classification and product aggregation use scoped persisted
  `LoanAccount` rows; statuses are normalized only for whitespace/punctuation
  and matched to the three approved labels. DPD qualifies only when the
  stored value is greater than 90. The chart and table share the same predicate
  and same materialized account list.
- **Tested and passed:** focused dashboard unit tests (4/4), full backend unit
  suite (168/168), PostgreSQL integration through the real provider, folder-
  mode whitespace verification, and Release build to the separate validation
  output directory.
- **Not tested:** authenticated dashboard rendering/reconciliation, browser
  console/network behavior, and screenshots. The sign-in route was confirmed
  in the visible in-app browser, but the UI URL timed out from direct terminal
  probes. The PostgreSQL calculations themselves were verified; authenticated
  browser rendering remains untested.
- **Schema limitation:** `LoanAccount` persists `OverdueDays` as a non-null
  integer; it has no due-date field or dated DPD snapshots. The calculation
  therefore trusts the current persisted DPD value. A missing/null due-date
  test and recalculation as of a historical report date are not representable
  without a data-model/workflow addition; the code does not invent dates.
- **Disposition:** OPEN. This work package is not complete under the owner's
  criteria until persisted-database and authenticated browser evidence passes.

## Scope limits

This checkpoint does not claim full-system completion, production readiness,
live email delivery, Finance configuration consumption, or authenticated
browser E2E. Production data, external providers, deployment and Git history
were not changed.

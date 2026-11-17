# Page inspection evidence

All evidence was captured from the authenticated live session at `https://cams.wakandi.co.tz`
in read-only mode. Customer records are not reproduced; only structure, labels and counts.

Legend: `observed` means seen directly in the live session, `code` means read from the
source repository, `unverified` means not yet established.

## Live navigation map

Captured 2026-11-17 by expanding every sidebar group.

| Group | Child | Live route |
|---|---|---|
| - | Dashboard | `/dashboard` |
| - | Client | `/clients` |
| Accounts | Applications | `/account/loan-application` |
| Accounts | Loans | `/account/loan` |
| Accounts | Savings | `/account/saving` |
| Transactions | Teller | `/transaction/teller-transaction` |
| Transactions | Online | `/transaction/online-transaction` |
| Transactions | All | `/transaction/all-transaction` |
| Accounting | Charts of Accounts | `/accounting/chart-of-accounts` |
| Accounting | Entries | `/accounting/entries` |
| Accounting | Ledger Entries | `/accounting/ledger-entries` |
| Accounting | Asset Types | `/accounting/assets` |
| Accounting | Fixed Asset | `/accounting/fixed-asset` |
| Accounting | Reports | `/accounting/reports` |
| - | Requests | `/requests` |
| - | Messages | `/messages` |
| Campaigns | Run Campaign | `/campaigns` |
| Campaigns | Active Campaigns | `/active-campaigns` |
| Reports | Loan | `/reports/loan` |
| Reports | Savings | `/reports/saving` |
| Reports | Transactions | `/reports/transaction` |
| Reports | Client | `/reports/client` |
| Reports | MSP | `/reports/msp` |
| Reports | Statement | `/reports/statement` |
| Import | Member | `/import/member` |
| Import | Account | `/import/account` |
| Import | Transaction | `/import/transaction` |
| - | Business Account | `/core/wba/business-account` |
| Settings | General | `/settings/account` |
| Settings | Accounting | `/settings/accounting-settings` |
| Settings | Branches | `/settings/branch` |
| Settings | Products | `/settings/products` |
| Settings | Policies | `/settings/policies` |
| Settings | Auto Debit | `/settings/auto-debit` |
| Settings | Users | `/settings/administrator` |
| Settings | Roles | `/settings/role` |
| Settings | Services | `/settings/service-provider` |

Route difference from the cloned source repository: the clone flattens routes
(`/account-loan`, `/settings/general`), while the live system nests them
(`/account/loan`, `/settings/account`). Enterprise uses the live routes as the
canonical public paths, with the clone's route names kept only as inventory keys.

## Page E-001 - Dashboard

| Field | Value |
|---|---|
| Route | `/dashboard` |
| Module | Dashboard |
| Captured | 2026-11-17 |
| Screenshot | `evidence/wakandi-dashboard.png` |
| State | Authenticated, branch `Main Branch`, organisation `MFSL MFI` (`101457`) |

Observed structure:

- Header: organisation name, organisation id, language selector (English), branch
  selector (`Main Branch`, state `Closed`), user initials and full name.
- Tabs: Overview, Members, Loans.
- KPI cards on Overview: Total Members (`1,111`), Outstanding Loan Principal
  (`TZS 85,736,787`), Principal in Arrears (`TZS 24,987,020`), Clients in Arrears (`32`).
- Sections: `FundsInVsFundsOut`, `Total Savings, Shares & Loans`,
  `Risk Snapshot: PAR Buckets`.
- Secondary widgets: chat launcher (HubSpot), Wakandi logo and footer.

Not yet captured:

- Network requests for the KPI values.
- Members and Loans tab contents.
- Chart definitions and date ranges.
- Empty, loading and error states.
- Filters and export behaviour.
- Role visibility rules.

## Page E-002 - Clients

| Field | Value |
|---|---|
| Route | `/clients` |
| Module | Clients |
| Captured | 2026-11-17 |
| Screenshot | `evidence/wakandi-clients.png` |
| State | Authenticated, list populated, 10 rows on page 1 of at least 5 pages |

Observed structure:

- Heading: `Clients` (level 2).
- Toolbar buttons: `Add Client`, `Add Group`, `Client Activation Link`, an unlabelled
  icon button, `Filter by Type`, `Filter by Status`.
- Search input with placeholder `Search`.
- Table columns: Member Id, Full Name, Reference Number, National Id, Type, Phone Number,
  Email Address, Status, KYC Status, DOJ, Group Name.
- Pagination: First, Previous, numbered pages, Next, Last.
- No export control observed on this page.

Observed behaviour:

- Group and filter controls are buttons, not links.
- Row count per page is 10.
- Sidebar remains mounted while navigating.

Not yet captured:

- Add Client, Add Group and Client Activation Link flows.
- Row actions and row menu contents.
- Filter option values.
- Column settings and sorting.
- Network request and response shapes.
- Permission differences by role.

## Page E-003 - Branches

| Field | Value |
|---|---|
| Route | `/settings/branch`, `/settings/branch/add`, `/settings/branch/edit/{id}` |
| Module | Settings |
| Captured | 2026-11-17 |
| Screenshot | `evidence/wakandi-branches-list.png`, `evidence/wakandi-branches-add-details.png`, `evidence/wakandi-branches-edit-opening-hours.png` |
| State | Authenticated, organisation `MFSL MFI`, three branch rows |

Observed structure, list:

- Heading `Branches` with an outlined `New Branch` action.
- Toolbar: search input with placeholder `Search` and an `Add Filters` control.
- Columns: Branch Name, Branch Code, Address, Region, District, Ward, row actions.
- Rows: three branches, one flagged `(default)` in the name column. Branch codes may
  be empty, so the code column is optional at the data level.
- Rows are ordered with the default branch first, then by name.

Observed structure, add and edit:

- Title `Add Branch` for a new branch and the branch name when editing, with a
  back action to the branch list.
- Details section fields: Branch name, Branch code, Street address, Region,
  District, Ward, Employees.
- Opening hours section: one row per weekday with a closed control and open and
  close times. Defaults are Monday to Saturday `08:00`-`17:00` and Sunday closed.
- Special dates section: dated exceptions that override the weekly schedule for
  that date, either closed or with different open and close times.

Observed validation copy:

- Branch name: 2 to 64 letters and spaces.
- Branch code: optional; 2 to 15 alphanumeric characters and spaces when supplied.
- Address: 2 to 256 characters.
- Employees: whole number from 0 to 999,999,999.
- Region and district are required.
- Closing time must be after opening time on every open day.

Network:

- `GET /cams-service/v2/branch?query=...` returns the branch list.
- `GET /cams-service/v2/branch/{id}` returns one branch.
- Responses use the envelope `{ result, targetUrl, success, error, unAuthorizedRequest, __abp }`.

Unverified behaviour:

- What `Deactivate branch` does to existing members, users and transactions.
- The complete option list behind `Add Filters`.
- Whether the add and edit screens are a gated wizard or a single scrolling form;
  the captured screenshots show Details and Opening hours on separate screens.
- Permission differences between roles for create and edit.

## Page E-004 - General settings

| Field | Value |
|---|---|
| Route | `/settings/account` |
| Module | Settings |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` (`101457`) |

Observed structure:

- Heading `General` / `General Settings` with two tabs: `Info` and `Appearance`.
- Info tab (read-only): Credit Union Name, Description, Address, Registration Number,
  License Number, Tax Number, Module Type, Mode, Stage, KYC Status, Wakandi Id,
  Transaction PIN (with `Update PIN` action), and an Online collections section with
  `Preferred savings product for online payments` and an `Edit` action.
- Appearance tab: appearance style presets (Wakandi / Modern / Classic), dark mode
  toggle, primary color picker (10 colors), UI scale slider, `Reset to Defaults` and
  `Save Settings`.

Network:

- `GET /cams-service/v2/settings/account/0` returns the organisation record.
- `GET /cams-service/v2/settings/account/online-collection/0` returns the preferred
  savings product and the list of saving products.

Unverified behaviour:

- Whether `Update PIN` and online-collection `Edit` persist server-side; their payloads
  were not captured (read-only inspection).
- Where appearance preferences are persisted (client vs server).

## Page E-005 - Accounting settings

| Field | Value |
|---|---|
| Route | `/settings/accounting-settings` |
| Module | Settings |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure:

- Heading `Accounting` with six tabs: Inter Branch Setting, Financial Year,
  General settings, Manage categories, Cash/Bank Accounts, Tax Rates.
- Inter Branch Setting tab: a single autocomplete field `Inter-BranchLedgerCode`
  loaded from `/cams-service/v2/settings/configurations/accounting-codes`, with
  Reset and Save actions.
- Financial Year tab: a grid of financial years loaded from
  `/accounts-nest/api/financial-years`.
- General settings / Manage categories / Cash/Bank Accounts / Tax Rates tabs
  are further schema-driven configuration screens.

Network:

- `GET /cams-service/v2/settings/configurations/schema` returns the field
  schema (create/update fields, types, autocomplete sources).
- `GET /cams-service/v2/settings/configurations/{key}` reads a configuration
  value (for example `creditunionledgercode`).
- `GET /accounts-nest/api/financial-years/schema` and
  `/accounts-nest/api/financial-years` for the Financial Year tab.

Unverified / blocked:

- The whole page is a schema-driven configuration system that depends on the
  accounting module (chart of accounts, financial years, categories, cash/bank
  accounts, tax rates), none of which exist in Enterprise yet. The route stays
  `planned` until those modules are built; implementing it now would require
  inventing the underlying accounting data model.

## Page E-006 - User management

| Field | Value |
|---|---|
| Route | `/settings/administrator`, `/settings/administrator/add`, `/settings/administrator/edit/{id}` |
| Module | Settings |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure, list:

- Heading `User Management` with a `NewUser` action.
- Toolbar: search input and `Add Filters` combobox.
- Columns: Email Address, Full Name, Phone Number, Status, Role Name, row actions.
- Rows: 19 users, 10 per page with pagination.
- Row action menu: Edit, Delete.

Observed structure, new user:

- Route `/settings/administrator/add`.
- Fields: Email Address (required), with a `Using Phone Number` toggle.
- Cancel and Next (disabled until email entered).

Observed structure, edit user (`/settings/administrator/edit/{id}`):

- Sections (expandable): User details, Roles, Branch Access, WBA Access, Teller.
- User details: Name (required), Middle Name, Surname (required), Email Address (required,
  disabled), Country code (combobox, disabled), Phone Number (disabled), Is Active (checkbox).
- Roles: checkboxes for all roles (Client Manager, Admin, Loan Officer, General Manager,
  Credit Committee, Auditor, Board Member, Accountant, Credit Officer, Board Member
  Representative, Teller, CEO, Branch Manager, Managing Director, Director).
- Branch Access: multi-select combobox (Main Branch, MFSL ARUSHA, MFSL MWANZA).
- WBA Access: Has WBA Access (checkbox).
- Teller: Is Teller (checkbox).
- Navigation: Back/Next between sections, Cancel/Save at the end.

Network:

- `GET /cams-service/v2/administrator/schema` returns create fields (name, middleName,
  surname, emailAddress, countryCode, phoneNumber, roleNames, hasWBAAccess, isTeller).
- `GET /cams-service/v2/administrator` returns the user list.
- `GET /cams-service/v2/administrator/{id}` returns one user.

Unverified behaviour:

- Whether Delete removes the user or deactivates them.
- The `allowAdminLogin` and `hasAccessToAllBranches` fields.
- The `tellerInformation` structure.

## Entry template

```
## Page E-NNN - <name>

| Field | Value |
|---|---|
| Route | |
| Module | |
| Captured | |
| Screenshot | |
| State | |

Observed structure:
- ...

Observed behaviour:
- ...

Network:
- ...

Not yet captured:
- ...

Unverified behaviour:
- ...
```

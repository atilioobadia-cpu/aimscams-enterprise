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

Observed teller section on the new-user form:

- Enabling Is Teller reveals required teller name, branch, general ledger,
  overage ledger and shortage ledger fields. Reserve ledger is optional.
- Branch and ledger selectors support selecting or searching. Their entries are
  institution data, not fixed choices to copy into Enterprise.
- Permission checkboxes: post principal, interest and penalty separately;
  allow inter-branch accounts lookup; allow inter-branch transactions.
- Maker-checker client transactions: deposit, withdraw, loan repayment,
  disburse loan, apply fee/penalty, reverse fee/penalty and error correction.
- Maker-checker general ledger transactions: record receipt, other income,
  record payment, record expense, pay corporate tax, bank/cash transfer,
  journal entry and reverse general ledger entry. The form states that enabled
  transaction types do not require approval and disabled types require approval.
- Required transaction modes are a multi-select: Cash, MNO, Bank and Transfer.
- Required opening-hours choices: Inside Opening Hours Only and Any Time.
- Required backdated restrictions: Today, Within X days, Current month,
  Current year and All time. Within X days shows a required days input with
  displayed bounds of 1–365.
- With sample required selections, Save became enabled. Save was not clicked;
  no user was created.

Enterprise decisions supplied by the user:

- New users receive an email to set their password.
- Administrators can create users and assign roles and branch access. Normal
  users must not be able to assign roles to themselves.
- Applicable selectors must support both selection and typing to search.

Network:

- `GET /cams-service/v2/administrator/schema` returns create fields (name, middleName,
  surname, emailAddress, countryCode, phoneNumber, roleNames, hasWBAAccess, isTeller).
- `GET /cams-service/v2/administrator` returns the user list.
- `GET /cams-service/v2/administrator/{id}` returns one user.

Unverified behaviour:

- Whether Delete removes the user or deactivates them.
- The `allowAdminLogin` and `hasAccessToAllBranches` fields.
- Persistence, invitation delivery and enforcement semantics are not established
  by the read-only walkthrough. The teller settings must not be represented as
  operational transaction controls until enforcement is implemented and tested.

## Page E-007 - Role management

| Field | Value |
|---|---|
| Route | `/settings/role` |
| Module | Settings |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure, list:
- Heading `Role Management` with `New Role` action.
- Toolbar: search input and `Add Filters` combobox.
- Columns: Role Name, Display Name, row action (edit).
- 17 roles, 10 per page with pagination.

Observed structure, create role (`/settings/role` dialog):
- Tabs: Details, Permissions, Audit history.
- Details: Name (required), Display Name (required), Role description (textarea).
- Permissions: `Select All` checkbox plus 97+ individual permission checkboxes
  (e.g. `[Group.Member.Edit]`, `Accountant`, `Admin`, `Admin: Create`, `Admin: Edit`,
  `Admin: Read`, `Client : Delete/Edit/Read`, `Settings Users : Approve/Delete/Edit/Read`,
  `Teller`, `Role: Create/Edit/View`, etc.).
- Navigation: Cancel/Save (Save disabled until required fields filled).

Unverified behaviour:
- Whether roles can be deleted.
- The audit history tab contents.
- Whether Wakandi permissions map 1:1 to Enterprise grant codes.
- Whether role name changes cascade to user assignments.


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

## Page E-008 - Product setup

| Field | Value |
|---|---|
| Route | `/settings/products` (tabs: Loan Product, Savings Product, Interest Rate, Fee & Penalties, Loan Provisioning) |
| Module | Settings |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure:
- Heading `Product Setup` with 5 tabs.
- **Loan Product tab**: list of loan products (Name, Interest Rate, Loan Amount, Tenure, Status). Row action opens detail view with Terms, Settings, Interest, Repayments, Guarantors/Collateral, Loan Product Charges sections.
- **Savings Product tab**: `Add new` button. Create form: Name (required), Type (combobox: Savings/Current/Deposits/Fixed Deposits/Recurring Deposits, required), Description (textarea). Terms: Minimum Balance, Minimum/Maximum Transaction Amount, Permission (combobox of 97 permissions), Allowed As Guarantor/Collateral, Primary Account, Allowed Multiple Accounts, Allow Interest Payout. Saving Product Charges and Accounting sections.
- **Interest Rate tab**: `Add new` button (no data). Create form: Name (required), Description, Frequency Type (combobox, required), Frequency (required), Start Date (date picker, required), End Date (date picker, required), Interest Rate Type (Fixed/Variable radio).
- **Fee & Penalties tab**: `Add Charge` button. List of charges (Account Number, Charge Name, Charge Type, General Ledger Code, Tax Rates, Tax Inclusive). Add Charge form: Charge Name (required), Charge Type (combobox, required), General Ledger Code (select), Tax Rates (select). Cancel/Create.
- **Loan Provisioning tab**: `Add new` button (no data visible).

Unverified behaviour:
- Loan product create/edit form (only viewed, not captured in full).
- Loan Provisioning create form.
- Whether products can be deleted or only deactivated.
- The Fee & Penalties tax rate selection mechanism.
- Full field set for each tab's create form beyond what was captured.

## Page E-009 - Policies

| Field | Value |
|---|---|
| Route | `/settings/policies` (tabs: Membership Policy, Credit Product Policy, Holidays) |
| Module | Settings |
| Captured | 2026-11-17 list; policy form captures 2026-10-22 |
| State | Authenticated, organisation `MFSL MFI` |
| Detailed evidence | `POLICY_REFERENCE_FIELD_CONTRACTS_2026-12-12.md` and linked `F:\Wakandi` captures |

Observed structure:
- Heading `Policies` with `Add New` button.
- Tabs: Membership Policy, Credit Product Policy, Holidays.
- Membership Policy list: Name, Member Type, Is Savings, Is Shares, Is Fees, Is Member Activation, SelfOnboardingPolicy, Status.
- Detailed Membership Policy create, Individual edit, and Group edit field inventories verified against read-only full-page captures.
- Credit Product Policy detail sections and Edit wizard sections/visible fields verified against captured screens 01-09.
- The reference Accounting Setting displays six required ledger rows.

Remaining evidence limits:
- Credit Product Policy detailed wizard evidence is Edit, not a dedicated Add New screen.
- Conditional toggle subfields, complete lookup option domains, every stage-tab body, approval transitions, and all Loan Charges/Guarantors and Collateral fields remain unverified.
- Holidays behavior and policy deletion behavior are outside these captures.

## Page E-010 - Auto Debit

| Field | Value |
|---|---|
| Route | `/settings/auto-debit` |
| Module | Settings |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure:
- Heading `Auto Debit Rules`.
- Columns: Rule, Name, Product/Charge Name, Source Product, Trigger Events, Priority, Requires Consent, Overridable, Status.
- No data available (empty list).
- Search and Add Filters combobox.

Unverified behaviour:
- Create/edit form (no data to inspect).
- Trigger events and rule configuration.

## Page E-011 - Services

| Field | Value |
|---|---|
| Route | `/settings/service-provider` |
| Module | Settings |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure:
- Heading `Services`.
- No visible content beyond the heading (possibly loads from external API).

Unverified behaviour:
- Full structure and fields.
- Whether services are configurable or read-only.

## Page E-012 - Savings

| Field | Value |
|---|---|
| Route | `/account/saving` |
| Module | Accounts |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure, list:
- Heading `Savings` with `NewSaving` action.
- Toolbar: search input, `Filter by Product`, `Filter by Status`, `Add Filters` combobox.
- Columns: Account Number, Member ID, Member Name, Product, Type, Creation Date, Status.
- No data available (empty list).

Observed structure, create saving (dialog):
- Fields: Client/Member (select, required), Product (select, required), Account Name (text).
- Cancel/Save (Save disabled until required fields filled).

Unverified behaviour:
- Whether savings accounts can be edited or only viewed.
- Full account detail view.
- Transaction operations on savings accounts.
- Whether the Client/Member and Product selectors are searchable.

## Page E-013 - Loans

| Field | Value |
|---|---|
| Route | `/account/loan` |
| Module | Accounts |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure, list:
- Heading `Loans` with tabs: Active, New, Closed.
- Toolbar: search input, `Filter by LoanOfficer`, `Add Filters` combobox, export, print.
- Columns: Account Number, Member Name, Product, Loan Officer, Status, Tenure, Loan Amount (TSh), Balance (TSh), Created Date, Overdue Days, Provisioning Status.
- Row actions: View Details, Edit.
- 36 entries, 10 per page with pagination.

Unverified behaviour:
- Loan detail view (View Details button).
- Edit form fields.
- Whether loans can be created directly or only via applications.
- New and Closed tab contents.

## Page E-014 - Loan applications

| Field | Value |
|---|---|
| Route | `/account/loan-application` |
| Module | Accounts |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure, list:
- Heading `Loan Applications` with `New Loan Application` button.
- Tabs: Pending, Approved, All.
- Toolbar: search input, `Filter by LoanOfficer`, `Filter by Status`, `Add Filters` combobox, export, print.
- Columns: Member Name, Product, Loan Officer, Stage, Status, Tenure, Tenure Period, Created Date, Loan Amount (TSh).
- Row actions: Edit.
- Stage shows KYC & Documentation status with assignee.

Unverified behaviour:
- New Loan Application create form.
- Application detail/edit form.
- Approval workflow.
- Stage transitions.

## Page E-015 - Loan application create

| Field | Value |
|---|---|
| Route | `/account/loan-application/create` |
| Module | Accounts |
| Captured | 2026-11-17 |
| State | Authenticated, organisation `MFSL MFI` |

Observed structure, create form:
- Heading `Create Loan Application`.
- Sections: Details, Additional Details, Next of Kin, Payment Destination, Loan Documents (expandable, disabled until Details complete).
- Details fields:
  - Client/Member (select dialog with search, required). Opens a searchable dialog listing members with name and ID.
  - Product (select, required, disabled until client selected).
  - Principal Amount (spinbutton, required).
  - Tenure (spinbutton, required).
  - Interest Rate (spinbutton, required, shows %).
  - Interest Rate Period (combobox: frequency type, required).
  - Interest Calculation Method (combobox, required).
  - Grace Period (spinbutton, default 0).
  - Interest On Grace Period (combobox: False/True).
- Navigation: Next button (disabled until required fields filled).

Unverified behaviour:
- Additional Details section fields.
- Next of Kin section fields.
- Payment Destination section fields.
- Loan Documents section fields.
- Whether the form supports file uploads.
- Interest Rate Period and Calculation Method options.
- Whether the application can be saved as draft.

## Page E-016 - Teller transaction

Captured 2026-11-17. Heading: Teller Transaction. Tabs: New Transaction, History, Requests. New Transaction has Choose Category: Client Transaction, General Ledger, Till Administration, Bulk Transaction. Client Transaction has 10 types: Shares Deposit, Shares Withdrawal, Savings Deposit, Savings Withdrawal, Loan Repayment, Disburse Loan, Apply Fee/Penalty, Reverse Fee/Penalty, Loan Application Fee, Error Correction.

Only structure was observed for E-016. Transaction posting, approval rules,
ledger behavior and financial calculations remain unverified. The Enterprise
transaction workspaces are therefore read-only, labeled synthetic development
data and recorded as `interactive`, not `ready`.

## Enterprise verification evidence, 2026-11-17

Read-only live inspection above is separate from Enterprise browser verification.
The Enterprise route report is
`evidence/enterprise-verification/2026-11-17T19-26-06-633Z-route-results.json`.
It records 41 visited routes with the expected `h1`, no denied routes, no
"unavailable" wording and zero console, page, failed-request or HTTP >= 400
issues. Desktop and 320px screenshots use the same timestamp in that directory.
This evidence verifies Enterprise reachability and honesty of labels; it does
not substitute for the missing live Wakandi behavioral inspection.

# Replication matrix

Maps every canonical live Wakandi route to its Enterprise route, permission
code, source API area and current status. The registry in
`src/routing/routes.ts` is the executable copy of the route table; this document
explains the mapping and records what is still unverified.

- Source inspected: live Wakandi navigation captured on 2026-11-17.
- Canonical rule: the live route is the Enterprise route. Clone route names such
  as `/settings-account` are inventory keys only (decision D-001).
- A route is `ready` only after its page passes the acceptance gate. `planned`
  routes stay visible in the navigation but are not routed, so a placeholder
  page is never served.
- UI visibility is not authorization. The API re-checks every grant; the
  navigation only hides a `ready` entry the user cannot use.

## Status definitions

| Status | Meaning |
|---|---|
| ready | Page, API, database, permissions and tests are accepted and committed. |
| planned | Live route known; implementation has not passed the acceptance gate. |
| unverified | Live route not yet opened, or source behaviour not yet recorded. |

## Canonical routes

| Phase | Module | Live route | Inventory key | Status | Permission | Source API area |
|---|---|---|---|---|---|---|
| 12 | Dashboard | `/dashboard` | `/dashboard` | ready | none (session required) | `GET /api/dashboard` |
| 2 | Clients | `/clients` | `/clients` | ready | `clients.view` | `GET/POST /api/clients`, `GET/PATCH /api/clients/{id}` |
| 3 | Savings | `/account/saving` | `/account-saving` | planned | `savings.view` | `GET/POST /api/settings/savings-accounts` |
| 4 | Loan applications | `/account/loan-application` | `/account-loan-application` | planned | `loans.view` | `GET/POST /api/settings/loan-applications` |
| 4 | Loans | `/account/loan` | `/account-loan` | planned | `loans.view` | `GET /api/settings/loans`, `GET /api/settings/loans/{id}` |
| 5 | Transactions | `/transaction/teller-transaction` | `/transaction-teller-transaction` | planned | `transactions.view` | transactions controller |
| 5 | Transactions | `/transaction/online-transaction` | `/transaction-online-transaction` | planned | `transactions.view` | transactions controller |
| 5 | Transactions | `/transaction/all-transaction` | `/transaction-all-transaction` | planned | `transactions.view` | transactions controller |
| 6 | Accounting | `/accounting/chart-of-accounts` | `/accounting-chart-of-accounts` | planned | `accounting.view` | accounting controller |
| 6 | Accounting | `/accounting/entries` | `/accounting-entries` | planned | `accounting.view` | accounting controller |
| 6 | Accounting | `/accounting/ledger-entries` | `/accounting-ledger-entries` | planned | `accounting.view` | accounting controller |
| 6 | Accounting | `/accounting/assets` | `/accounting-assets` | planned | `accounting.view` | accounting controller |
| 6 | Accounting | `/accounting/fixed-asset` | `/accounting-fixed-asset` | planned | `accounting.view` | accounting controller |
| 6 | Accounting | `/accounting/reports` | `/accounting-reports` | planned | `accounting.view` | accounting controller |
| 7 | Requests | `/requests` | `/requests` | planned | `transactions.view` | requests controller |
| 8 | Messages | `/messages` | `/messages` | planned | `messages.view` | `GET/POST /api/messages` |
| 9 | Campaigns | `/campaigns` | `/campaigns` | planned | `messages.view` | messages controller |
| 9 | Campaigns | `/active-campaigns` | `/active-campaigns` | planned | `messages.view` | messages controller |
| 11 | Reports - Loans | `/reports/loan` | `/reports-loan` | planned | `reports.view` | dashboard and loan reports |
| 11 | Reports - Savings | `/reports/saving` | `/reports-saving` | planned | `reports.view` | dashboard and savings reports |
| 11 | Reports - Transactions | `/reports/transaction` | `/reports-transaction` | planned | `reports.view` | transaction reports |
| 11 | Reports - Clients | `/reports/client` | `/reports-client` | planned | `reports.view` | client reports |
| 11 | Reports - MSP | `/reports/msp` | `/reports-msp` | planned | `reports.view` | MSP report (taxonomy unverified) |
| 11 | Reports - Statements | `/reports/statement` | `/reports-statement` | planned | `reports.view` | statement reports |
| 10 | Import | `/import/member` | `/import-member` | planned | `imports.view` | `GET/POST /api/settings/imports` |
| 10 | Import | `/import/account` | `/import-account` | planned | `imports.view` | `GET/POST /api/settings/imports` |
| 10 | Import | `/import/transaction` | `/import-transaction` | planned | `imports.view` | `GET/POST /api/settings/imports` |
| 12 | Business account | `/core/wba/business-account` | `/business-account` | planned | none assigned | not present in source API inventory |
| 1 | Settings | `/settings/account` | `/settings-account` | planned | `settings.organisation.view` | `GET/PATCH /api/settings/organisation` |
| 1 | Settings | `/settings/accounting-settings` | `/settings-accounting` | planned | `settings.accounting.view` | settings controller |
| 1 | Settings | `/settings/branch` | `/settings-branch` | planned | `settings.branch.view` | `GET/POST /api/settings/branches` |
| 1 | Settings | `/settings/products` | `/settings-products` | planned | `settings.product.view` | `GET/POST /api/settings/products/*` |
| 1 | Settings | `/settings/policies` | `/settings-policies` | planned | `settings.policy.view` | `GET/POST /api/settings/policies/*` |
| 1 | Settings | `/settings/auto-debit` | `/settings-auto-debit` | planned | `settings.autodebit.view` | `GET/POST /api/settings/auto-debit-rules` |
| 1 | Settings | `/settings/administrator` | `/settings-administrator` | planned | `settings.user.view` | settings users controller |
| 1 | Settings | `/settings/role` | `/settings-role` | planned | `settings.role.view` | settings roles controller |
| 1 | Settings | `/settings/service-provider` | `/settings-service-provider` | planned | none assigned | settings controller |

## Permission mapping

Source permissions are written as `Resource : Action`. Enterprise codes are
lowercase dotted paths, `<area>.<resource>.<action>`, with the resource name
pluralised. Only `clients.view`, `dashboard.members.view` and the route codes in
the table above are currently referenced by code; the rest are reserved names
and must be checked against the seeded grants when the page is implemented.

| Source permission | Enterprise code |
|---|---|
| `Accounting Period : Create` | `accounting.periods.create` |
| `Accounting Period : Edit` | `accounting.periods.edit` |
| `Accounting Period : View` | `accounting.periods.view` |
| `Client : Create` | `clients.create` |
| `Client : Edit` | `clients.edit` |
| `Client : View` | `clients.view` |
| `Import : Create` | `imports.create` |
| `Import : View` | `imports.view` |
| `Journal Entry : Create` | `accounting.entries.create` |
| `Journal Entry : Edit` | `accounting.entries.edit` |
| `Journal Entry : View` | `accounting.entries.view` |
| `Loan Account : Create` | `loans.create` |
| `Loan Account : Edit` | `loans.edit` |
| `Loan Account : View` | `loans.view` |
| `Message : Create` | `messages.create` |
| `Message : View` | `messages.view` |
| `Savings Account : Create` | `savings.create` |
| `Savings Account : Edit` | `savings.edit` |
| `Savings Account : View` | `savings.view` |
| `Settings Accounting : Edit` | `settings.accounting.edit` |
| `Settings Accounting : View` | `settings.accounting.view` |
| `Settings Auto Debit : Create` | `settings.autodebit.create` |
| `Settings Auto Debit : Edit` | `settings.autodebit.edit` |
| `Settings Auto Debit : View` | `settings.autodebit.view` |
| `Settings Branch : Create` | `settings.branch.create` |
| `Settings Branch : Edit` | `settings.branch.edit` |
| `Settings Branch : View` | `settings.branch.view` |
| `Settings Organisation : Edit` | `settings.organisation.edit` |
| `Settings Organisation : View` | `settings.organisation.view` |
| `Settings Policy : Create` | `settings.policy.create` |
| `Settings Policy : Edit` | `settings.policy.edit` |
| `Settings Policy : View` | `settings.policy.view` |
| `Settings Product : Create` | `settings.product.create` |
| `Settings Product : Edit` | `settings.product.edit` |
| `Settings Product : View` | `settings.product.view` |
| `Settings Role : Create` | `settings.role.create` |
| `Settings Role : Edit` | `settings.role.edit` |
| `Settings Role : View` | `settings.role.view` |
| `Settings User : Create` | `settings.user.create` |
| `Settings User : Edit` | `settings.user.edit` |
| `Settings User : View` | `settings.user.view` |
| `System Log : View` | `systemlogs.view` |
| `Transaction : Approve` | `transactions.approve` |
| `Transaction : Create` | `transactions.create` |
| `Transaction : Edit` | `transactions.edit` |
| `Transaction : Reject` | `transactions.reject` |
| `Transaction : View` | `transactions.view` |

Enterprise-only codes without a source counterpart:

| Code | Reason |
|---|---|
| `dashboard.members.view` | Guards the member totals returned by `GET /api/dashboard/members`. The source dashboard has no per-endpoint permission decorator, so the Enterprise endpoint is scoped by an explicit grant. |
| `reports.view` | Reports are a navigation group in the live system with no dedicated source permission; reserved until each report hub is inspected. |

## Unverified and incomplete areas

- The tracker currently lists only 34 live routes; the Settings routes above come
  from the live navigation capture in `PAGE_INSPECTION_EVIDENCE.md` and still
  need their own tracker rows before implementation.
- Report subpages must be discovered by opening each report hub. Report rows stay
  planned until then.
- The MSP report taxonomy is synthetic in the source and the published regulator
  list is unavailable; do not encode a taxonomy until it is evidenced.
- `/core/wba/business-account` has no source API area in the inventory. Treat it
  as unverified, not as an empty page to invent.
- Permission codes marked reserved are not yet seeded or enforced. Adding a page
  requires a migration, a seeded grant and a backend authorization test.

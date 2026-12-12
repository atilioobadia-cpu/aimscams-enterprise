# Source workflow inventory

Workflows read from source code on 2026-11-17. Live behaviour is confirmed per page in
`PAGE_INSPECTION_EVIDENCE.md` before implementation. Nothing here is invented.

## Authentication

Files: `apps/api/src/auth/*`, `apps/api/src/users/*`.

1. Password sign-in creates a session and, where policy requires, an MFA challenge.
2. MFA challenge is verified before the session becomes usable.
3. Failed attempts are recorded; accounts can be locked and unlocked by an administrator.
4. Password reset issues a token, confirms it, then invalidates other sessions.

Enterprise divergence: email OTP replaces TOTP, and lockout escalates 5, 6, 9, 12, 15
minutes. Divergence is documented and tested.

## Client lifecycle

Files: `apps/api/src/settings/settings.service.ts`.

1. Next reference number is generated per institution.
2. Client is created with type, identity, contact and group.
3. KYC status moves PENDING to APPROVED or REJECTED.
4. Client status moves PENDING to ACTIVE or INACTIVE.
5. KYC documents are uploaded and downloaded per client.

## Savings

Files: `settings.service.ts`, `settings.logic.ts`.

1. Account is opened against a savings product and client.
2. Product defines interest and limits.
3. Account status can be updated.
4. Movements are produced by teller transactions, not by direct edits.

## Loan application and loan

Files: `settings/loan-applications.logic.ts`, `settings.service.ts`.

Validated fields: tenure count and period (DAYS, WEEKS, MONTHS), principal, interest
rate in basis points, interest method, payment destination, economic sector, documents.

Document rules: maximum 5 documents, maximum 2 MB each, kinds NATIONAL_ID, PAYSLIP,
BANK_STATEMENT, BUSINESS_LICENSE, COLLATERAL, OTHER.

Application states: DRAFT, SUBMITTED, APPROVED, REJECTED, CANCELLED.

Loan states: DRAFT, SUBMITTED, IN_REVIEW, APPROVED, DISBURSED, ACTIVE, DELINQUENT,
NPA, RESCHEDULED, CLOSED.

Schedule: generated per installment with opening principal, principal, interest, total,
closing principal and paid amount. Interest methods are reducing balance equal
installment, reducing balance equal principal, and flat rate. Money is in integer minor
units.

## Teller and transactions

Files: `transactions/transactions.catalog.ts`, `transactions.logic.ts`,
`transactions.service.ts`.

Teller categories: CLIENT, GENERAL_LEDGER, TILL, BULK.

Client operations include savings deposit and withdrawal, shares deposit and withdrawal,
loan repayment, loan disbursement, application fee, fee or penalty apply and reverse,
and error correction.

General ledger operations include receipt, payment, other income, expense, corporate
tax, journal entry, contra and reversal.

Till operations: opening, balance, transfer. Bulk operations: deposit and loan
disbursement.

Transaction states: SUBMITTED, APPROVED, REVERSED, CANCELLED.
Accounting states: PENDING, POSTED, FAILED.

Till balance excludes reversed movements and their originals.

## Accounting

Files: `accounting/accounting.service.ts`, `accounting.controller.ts`.

1. Transaction events are queued in an outbox.
2. Posting policies map an event code to debit and credit accounts.
3. Entries are created as drafts, then posted or reversed.
4. Periods can be opened and closed; posting is rejected into a closed period.
5. Ledger and trial balance read from posted entries only.
6. Fixed assets and asset types are maintained separately.

## Imports

Files: `settings.service.ts`, `settings.controller.ts`.

1. Batch is created for member, account or transaction import.
2. Rows are validated.
3. Batch is completed, producing records and per-row errors.

## Messaging and campaigns

Files: `messages/messages.service.ts`, `apps/worker`.

1. Template is created or selected.
2. Message is sent through the provider.
3. Delivery is logged.
4. Campaign targets a segment and produces message logs.

## Reporting

Files: `accounting.service.ts`, `dashboard.service.ts`, source report pages.

Reports read from posted accounting entries, loans, schedules, savings, transactions and
clients. Each report has its own filters, columns and export. MSP returns aggregate
loans by product, sector and risk classification.

## Open verification items

- Live approval steps and who may approve.
- Whether the live system allows partial loan repayment allocation.
- Live till open and close rules.
- Live message provider and delivery states.
- Live campaign audience rules.

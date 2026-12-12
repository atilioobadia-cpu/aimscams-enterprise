# Reporting specification

Status: research in progress. This file records reporting requirements and current AIMSCams reporting behavior. It is not a complete reporting specification. It is not legal or accounting advice.

Last updated: 2026-12-04

## Scope

This file covers:

- Regulatory reporting requirements from official sources.
- Management and operational reporting requirements.
- Current AIMSCams reporting implementation.
- Report source-data definitions.
- Reconciliation and unresolved reporting items.

## Evidence rule used here

- `VERIFIED` means the source text and citation were directly reviewed.
- `PARTIALLY VERIFIED` means an official source exists, but the full instrument or applicability has not yet been reviewed.
- `UNKNOWN` means the current source or rule has not been established.
- `CONFLICTING` means official sources disagree or the effective source cannot be determined.

No report definition, calculation, deadline, or template is presented as a rule unless an authoritative source supports it.

## Regulatory reporting requirements

### Mainland SACCOS

Authoritative source: Microfinance (Savings and Credit Cooperative Societies) Regulations, 2019, GN 675.

| Requirement | Source | Evidence status |
|---|---|---|
| Periodic reports in the format and frequency prescribed by the Bank or delegated authority | GN 675, regulation 67 | `PARTIALLY VERIFIED` |
| Annual audited accounts and audit report within four months of year-end | GN 675, regulation 52 | `PARTIALLY VERIFIED` |
| Audited financial statements displayed throughout the year | GN 675, regulation 53 | `PARTIALLY VERIFIED` |
| Monthly credit information submission | GN 675, regulation 83 | `PARTIALLY VERIFIED` |
| Borrower consent for credit information sharing | GN 675, regulation 84 | `PARTIALLY VERIFIED` |

### TCDC supervision and annual reporting

Authoritative sources:

- TCDC SACCOS Supervision Handbook, second edition, November 2024.
- TCDC SACCOS Annual Performance Report 2025.

| Requirement | Source | Evidence status |
|---|---|---|
| Off-site reporting forms include income statement, balance sheet, market conduct indicators, and prudential indicators | TCDC handbook, Appendix 6 | `PARTIALLY VERIFIED` |
| Forms are filed monthly or quarterly as specified by TCDC | TCDC handbook, Appendix 6 | `PARTIALLY VERIFIED` |
| TCDC annual report includes a periodic report summary for licensed SACCOS | TCDC SACCOS Annual Performance Report 2025, Appendix C, Table 61 | `PARTIALLY VERIFIED` |
| TCDC uses CAMELS-style supervision and prudential indicators | TCDC annual reports | `PARTIALLY VERIFIED` |

### Zanzibar SACCOS

Authoritative source: Zanzibar Microfinance Service Act, No. 9 of 2023; Zanzibar SACCOS Regulations, 2025, GN 58/2025.

| Requirement | Source | Evidence status |
|---|---|---|
| Periodic reports in the format and frequency prescribed by the Bank or delegated authority | Zanzibar Act, section 46; Zanzibar regulations, regulation 65 | `PARTIALLY VERIFIED` |
| Monthly credit information submission | Zanzibar regulations, regulations 74-75 | `PARTIALLY VERIFIED` |
| Borrower consent for credit information sharing | Zanzibar regulations, regulation 75 | `PARTIALLY VERIFIED` |

### Mainland Tier 1 and Tier 2

Authoritative sources:

- Banking and Financial Institutions (Microfinance Activities) Regulations, 2014, GN 298.
- Microfinance (Non-Deposit Taking Microfinance Service Providers) Regulations, 2019, GN 679.

| Requirement | Source | Evidence status |
|---|---|---|
| Tier 1 reporting under Microfinance Activities Regulations | GN 298, regulations 67-68 | `PARTIALLY VERIFIED` |
| Tier 2 periodic reports in the format and frequency prescribed by BOT | GN 679, regulation 50 | `PARTIALLY VERIFIED` |
| Tier 2 monthly credit information submission | GN 679, regulation 35 | `PARTIALLY VERIFIED` |

## Reports required by management and operations

The following report categories are required by the core-system design and observed SACCOS reporting practice. They must be verified against official templates and institution policy before implementation.

### Portfolio reports

- Loan portfolio summary.
- Outstanding loans.
- Loan disbursement report.
- Repayment report.
- Arrears report.
- Portfolio at Risk report.
- Default report.
- Loan classification.
- Provisioning.
- Restructured loans.
- Written-off loans.
- Recoveries.

### Member and savings reports

- Member register.
- New members.
- Inactive members.
- Member statements.
- Savings balances.
- Deposit movements.
- Share capital.
- Member exit and refund.

### Finance reports

- Trial balance.
- General ledger.
- Income statement.
- Balance sheet.
- Cash flow.
- Bank reconciliation.
- Cashbook.
- Branch profitability.
- Consolidated financial statements.

### Compliance and regulatory reports

- TCDC periodic return.
- TCDC Form 16-20 statement of financial position.
- TCDC Form 16-20 comprehensive income form.
- Monthly management report.
- Monthly complaints report (Form No. 2).
- Loan classification and provisioning schedule.
- Portfolio at Risk.
- Interest rate, fee, and charge disclosure.
- Ten largest loans.
- Ten largest depositors.
- Insider and related-party loans.
- Register of members.
- Register of nominees.
- Collateral register.
- Loan ledger and guarantor register.
- Register of board and committee members.
- Guarantor disclosure statements.
- Budget versus actual.
- Income statement.
- Balance sheet.
- Statement of cash flows.
- Statement of changes in equity.
- Notes to financial statements.
- Monthly management report.
- Borrowings from apex bodies and banks.
- Parameter lists.
- Reporting calendar.
- Monthly complaints report.
- Meeting report.
- Contributions and dividend workbooks.

## Current AIMSCams reporting implementation

Current code reviewed read-only:

- `backend/Reporting/DashboardMembers.cs`
- `backend/Reporting/DashboardReports.cs`
- `backend/Transactions/TransactionPostingService.cs`

Observed behavior:

- The system has dashboard member reporting.
- The system has dashboard report endpoints.
- Transaction posting stores loan posting components, including principal, interest, charges, penalties, and management fee.
- Transaction posting stores value date, currency, amount, and source reference.
- Transaction posting uses idempotency keys and source references.
- Audit events are recorded for transaction creation and posting.

This is implementation behavior. It does not establish that the current reporting logic matches regulatory requirements.

## Report data definitions

No report data dictionary is included yet.

For each report, the following must be defined before implementation:

- Business purpose.
- Intended user and role.
- Source entities and tables.
- Required joins.
- Filters.
- Grouping.
- Aggregation.
- Formula definitions.
- Treatment of cancelled or reversed transactions.
- Treatment of unposted transactions.
- Date basis.
- Currency and rounding.
- Reconciliation assertions.
- Relevant regulatory reference.

Do not invent AIMSCams database table names. Distinguish reference schemas from proposed schemas.

## Report query catalogue

No report query catalogue is included yet.

Where possible, provide illustrative SQL or pseudocode based on verified source-data definitions. Do not present invented queries as implementation-ready.

## Reconciliation assertions

The following must be defined and tested:

- General ledger versus loan subledger.
- General ledger versus savings subledger.
- Cashbook versus physical cash.
- Bank book versus bank statement.
- Branch balances versus consolidated balances.
- Loan principal versus outstanding schedules.
- Accrued interest versus interest income.
- Provisions versus classified portfolio.
- Report totals versus source transactions.

Each assertion must identify source data, cutoff date, expected differences, tolerance, reviewer, and evidence.

## Unresolved reporting items

1. The current TCDC and BOT reporting templates are not fully extracted.
2. The reporting frequency for Mainland SACCOS categories is not established.
3. The reporting deadline for each form is not established.
4. The submission channel for each form is not established.
5. The report data dictionary is not defined.
6. The report query catalogue is not defined.
7. The treatment of cancelled, reversed, and unposted transactions in reports is not defined.
8. The date basis for each report is not established.
9. The currency and rounding rules for reports are not established.
10. The reconciliation assertions are not defined.
11. The current AIMSCams reporting logic must be mapped to verified requirements without changing code.

## Next reporting work

1. Obtain and inspect current TCDC and BOT reporting templates.
2. Extract field-level definitions, validations, frequencies, deadlines, and channels.
3. Define report data dictionaries from verified source data.
4. Define reconciliation assertions for each report.
5. Map current AIMSCams reporting implementation to verified requirements.
6. Create illustrative queries only after source-data definitions are established.
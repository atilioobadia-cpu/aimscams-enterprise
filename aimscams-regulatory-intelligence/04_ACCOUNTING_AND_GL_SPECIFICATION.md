# Accounting and GL specification

Status: research in progress. This file records accounting and general-ledger findings from official and authoritative sources. It does not create a chart of accounts, journal mapping, or accounting policy for AIMSCams. It is not legal or accounting advice.

Last updated: 2026-12-04

## Scope

This file covers:

- Accounting framework and standards applicable in Tanzania.
- Cooperative and SACCOS accounting and audit requirements.
- Microfinance SACCOS accounting, classification, provisioning, interest accrual, and write-off requirements.
- TCDC core-system accounting requirements.
- AIMSCams current accounting implementation behavior.
- Required reconciliation controls.

## Evidence rule used here

- `VERIFIED` means the source text and citation were directly reviewed.
- `PARTIALLY VERIFIED` means an official source exists, but the full instrument or applicability has not yet been reviewed.
- `UNKNOWN` means the current source or rule has not been established.
- `CONFLICTING` means official sources disagree or the effective source cannot be determined.

No account code, journal entry, or accounting treatment is inferred from a generic source. The owner confirms institution-specific Finance and stakeholder approvals are complete; use the approved runtime configuration. This research package does not reproduce every approved ledger ID or tolerance, so its omissions are configuration-evidence retrieval gaps, not pending approvals.

## Accounting framework

### Tanzania financial reporting framework

Authoritative sources identify the following framework:

- Tanzania has adopted IFRS Accounting Standards as issued by the IASB.
- Tanzania has adopted the IFRS for SMEs Accounting Standard without modification.
- The National Board of Accountants and Auditors (NBAA) is the accounting standard setter.
- NBAA Technical Pronouncement No. 1 of 2018 sets the framework for financial statements for periods beginning on or after 1 April 2019.
- Tanzania Financial Reporting Standard No. 1, revised in 2020 and effective from 1 January 2021, governs the report by those charged with governance.

The applicable framework depends on entity type, public accountability, size, and sector. The exact framework for a given SACCOS or microfinance institution must be confirmed with the institution, its auditor, and the relevant regulator.

### Cooperative accounting and audit requirements

Authoritative sources identify the following:

- Cooperative Societies Regulations, 2015, regulation 52, requires financial statements including statement of financial position, statement of comprehensive income, statement of cash flows, statement of changes in equity, accounting policies and explanatory notes, and other relevant information.
- Cooperative Societies Act, 2013, section 55, as summarized by authoritative legal guidance, requires preparation of accounts within three months after the financial year ends and audit by COASCO or another competent registered auditor appointed by the general meeting and approved by the Registrar.
- The audited accounts are presented to a general meeting within four months after the period ends.
- Cooperative Societies Regulations, 2018, GN 223, amended cooperative society regulations.

The 2015 regulations are a scanned TCDC publication. Their current applicability, amendments, and interaction with the 2025 revised Cooperative Societies Act must be verified before implementation.

### Microfinance SACCOS accounting requirements

Authoritative source: Microfinance (Savings and Credit Cooperative Societies) Regulations, 2019, GN 675.

| Requirement | Source | Evidence status |
|---|---|---|
| Proper books of accounts and records must be kept. | GN 675, regulation 51 | `PARTIALLY VERIFIED` |
| Records must correctly explain all transactions, including loan applications and loan transactions. | GN 675, regulation 51 | `PARTIALLY VERIFIED` |
| Financial position must be determinable with reasonable accuracy at any time. | GN 675, regulation 51 | `PARTIALLY VERIFIED` |
| Underlying documentation must be retained. | GN 675, regulation 51 | `PARTIALLY VERIFIED` |
| Financial year runs from 1 January to 31 December. | GN 675, regulation 51 | `PARTIALLY VERIFIED` |
| Annual audited accounts and audit report must be submitted within four months of year-end. | GN 675, regulation 52 | `PARTIALLY VERIFIED` |
| Audited financial statements must be displayed in a conspicuous position in the principal place of business and branches throughout the year. | GN 675, regulation 53 | `PARTIALLY VERIFIED` |
| Audited financial statements must include balance sheet, income statement, cash flow statement, and statement of changes in equity. | GN 675, regulation 53 | `PARTIALLY VERIFIED` |
| Internal auditor duties include cash verification, bank reconciliation, reconciliation between general ledger and subsidiary ledger balances, loan file compliance, asset verification, provision adequacy, and policy compliance. | GN 675, regulation 56 | `PARTIALLY VERIFIED` |
| Interest accrual on delinquent loans must be suspended after 90 days delinquency. | GN 675, regulation 41 | `PARTIALLY VERIFIED` |
| Accrued but uncollected interest must be reversed and placed in suspense. | GN 675, regulation 41 | `PARTIALLY VERIFIED` |
| A loan may be restored to accrual basis if the borrower regularizes it. | GN 675, regulation 41 | `PARTIALLY VERIFIED` |
| Loans must be classified into current, especially mentioned, substandard, doubtful, and loss. | GN 675, regulation 40 | `PARTIALLY VERIFIED` |
| Minimum provisioning percentages apply to especially mentioned, substandard, doubtful, and loss loans. | GN 675, regulation 40 | `PARTIALLY VERIFIED` |
| Restructured loans have restrictions on restructuring frequency and upgrading. | GN 675, regulation 42 | `PARTIALLY VERIFIED` |
| Written-off loans must be maintained off-balance sheet, collection efforts must continue, and information must be kept confidential. | GN 675, regulation 43 | `PARTIALLY VERIFIED` |
| Consumer protection disclosures apply to shares, savings, deposits, loans, guarantors, complaints, and debt recovery. | GN 675, regulations 72-79 | `PARTIALLY VERIFIED` |

### TCDC core-system accounting requirements

Authoritative source: TCDC Guidelines on Acquisition or Developing a Core SACCOS System in Tanzania, issue date 2024-10-31.

| Requirement | Source | Evidence status |
|---|---|---|
| The system must provide a structure to build a chart of accounts that is flexible at least five levels, consistent and common across SACCOS transactions. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must meet SACCOS fundamental accounting needs for loans, contributions, shares, savings, deposits, accounts payable, accounts receivable, expenses, employees, fixed assets, equity, registry, and payroll. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must manage a fixed asset register. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must adhere to the accrual concept. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must support reconciliation of accounts and transactions. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must allow automatic posting into respective ledgers. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must allow journal entries and support bulk posting of entries. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must enforce the approval process. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must generate reports required by the regulator, SCCULT (1992) Ltd, and other stakeholders. | TCDC core-system guideline | `PARTIALLY VERIFIED` |

## AIMSCams current accounting implementation behavior

Current code reviewed read-only:

- `backend/Seeding/ConfigurationSeedData.cs`
- `backend/Seeding/ConfigurationSeeder.cs`
- `backend/Transactions/TransactionPostingService.cs`
- `backend/Access/LoanAccount.cs`
- `backend/Access/LoanAccountService.cs`

Observed behavior:

- The system uses integer minor units for money.
- COA groups and ledgers are seeded from an approved configuration manifest.
- Transaction posting requires explicit ledger IDs.
- Every selected ledger must be active and belong to the institution.
- Debit and credit amounts must balance.
- Transactions are created as drafts, submitted, then posted by a different authorized checker.
- Posting writes a journal and updates ledger balances in one transaction boundary.
- Loan posting components include principal, interest, charges, penalties, and management fee.
- Loan account entities store management fee rate, management fee ledger, and management fee charged amount.
- Management fee is deducted at disbursement and validated against configured rate and ledger.
- Loan schedule installments store principal due, interest due, and paid amounts.
- Audit events are recorded for transaction creation and posting.

This is implementation behavior. It does not establish that the seeded COA, mappings, or posting rules are legally or regulatorily sufficient.

## Chart of accounts

The owner confirms that the COA already implemented in AIMSCams is the authoritative institution chart. Do not recreate, replace, or infer a different chart. Financial UI and posting flows must retrieve/select from that existing chart; transaction users choose active approved ledgers for each transaction, and the service must continue to enforce branch/institution scope, authorization and balanced journals.

Before wiring or extending a posting flow, inspect the existing chart read-only and verify the selected ledger IDs, active state, hierarchy and transaction compatibility. This is an implementation linkage check, not permission to alter account values. An external comparison to a TCDC chart is not a prerequisite to using the owner's chart, but the system must not claim regulatory/auditor compliance without authoritative evidence.

The applicable financial-reporting framework, auditor-approved event/component accounting treatment, and numeric reconciliation tolerances remain open. See [owner decisions](owner-decisions.md).

## Journal entry matrix

The owner has confirmed that Finance and institutional stakeholders have approved the accounting rules and mappings. The package copy does not contain the complete machine-readable mapping matrix or the runtime COA IDs. Treat that as an evidence retrieval gap, not a pending approval. Use the institution's saved transaction configuration and provisioning-rule ledger references; do not add duplicate ledgers or substitute a generic chart. A read-only runtime inventory is still needed to verify which approved mapping is loaded in the intended database.

The following scenarios must be mapped with source-backed or approved-policy justification:

1. Loan application, if accounting recognition applies.
2. Loan approval.
3. Loan account creation.
4. Loan disbursement.
5. Management fee deduction.
6. Interest accrual.
7. Repayment.
8. Partial repayment.
9. Penalty assessment.
10. Fee waiver.
11. Interest suspension.
12. Accrued interest reversal.
13. Provision recognition.
14. Provision adjustment.
15. Loan restructuring.
16. Loan write-off.
17. Recovery after write-off.
18. Early settlement.
19. Refund.
20. Transaction reversal.
21. Cash-to-bank transfer.
22. Inter-branch transfer.

For each scenario, the following must be recorded:

- Debit account.
- Credit account.
- Amount basis.
- Trigger.
- Reversal treatment.
- Source.

Statutory accounting requirements and recommended accounting design must be clearly separated.

## Reconciliation rules

The high-level control catalogue is in `reconciliation-rules.md`. Approved institution-specific tolerances and correction authorities are not reproduced in this accounting specification; retrieve them from the runtime configuration without requesting re-approval.

The following must be defined and tested:

- General ledger versus loan subledger.
- General ledger versus savings subledger.
- Cashbook versus physical cash.
- Bank book versus bank statement.
- Branch balances versus consolidated balances.
- Loan principal versus outstanding schedules.
- Accrued interest versus interest income.
- Provisions versus classified portfolio.

Each reconciliation must identify source data, cutoff date, expected differences, tolerance, reviewer, and evidence.

## Evidence retrieval items (not approval requests)

1. Read the approved accounting-framework and policy records from the intended runtime configuration.
2. Inventory actual active COA ledgers and their hierarchy without changing them.
3. Read persisted event-to-ledger, tax, and inter-branch mappings and verify transaction services use them.
4. Verify the saved Finance treatment for fees, penalties, provisions, write-offs, recoveries, restructurings, refunds, interest suspense, and reversals against posted journal records.
5. Read approved reconciliation tolerances and correction authority from the existing institutional configuration.
6. Treat a missing runtime record or mismatch as a technical discrepancy against the approved decision, not as a reason to ask for re-approval.

The system owner's clarification dated 2026-12-04 supersedes older package passages that described Finance or auditor approval as pending. No global COA replacement or synthetic institution mapping is authorized.

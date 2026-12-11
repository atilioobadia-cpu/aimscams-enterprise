# AIMSCAMS Enterprise MFI/SACCOS Requirements, Configurations and Reporting Research

Date prepared: 2026-12-04
Scope: AIMSCAMS Enterprise, Tanzania-first MFI/SACCOS, with Wakandi CAMS as reference and Frappe Lending as a lending-architecture reference.
Source note: This document is research-based. Items requiring exact legal interpretation are marked `PARTIALLY VERIFIED` unless checked against the cited primary source.

## 1. Product positioning

AIMSCAMS Enterprise is not only a lending system. It is a core SACCOS/MFI platform. Lending is one major engine, alongside:

- member registration and lifecycle management
- savings and deposit management
- share capital and dividends
- general ledger accounting
- transactions and reconciliation
- branch, staff, roles and permissions
- regulatory, management and statutory reporting
- audit, security and compliance controls

The product should behave like a SACCOS/MFI core system, while Wakandi CAMS remains a reference for UI and workflow, not a copy target.

## 2. Primary Tanzanian sources

- Microfinance Act 2018 (Tier 1-4 microfinance providers; SACCOS are Tier 3).
- Microfinance (Savings and Credit Cooperative Societies) Regulations 2019.
- Cooperative Societies Act 2013 / revised cooperative legislation.
- Bank of Tanzania (BOT) delegated supervision to TCDC for Tier 3 and LGAs for Tier 4.
- TCDC Core SACCOS System acquisition/development guidelines.
- TCDC SACCOS Supervision Handbook / risk-based supervision guidance.
- TCDC SACCOS annual performance reports and periodic questionnaire.
- National financial reporting standards and audit requirements.
- Personal Data Protection Act 2022 and regulations.
- National Payment Systems Act and BoT payment system rules where payments are integrated.
- Anti-Money Laundering Act and regulations where applicable.

## 3. Institution and regulatory classification

Before applying a rule, the system must establish:

- mainland Tanzania vs Zanzibar jurisdiction
- legal form: registered cooperative/SACCOS, MFI, bank, community group, company, NGO, etc.
- tier/category and licence/registration status
- products and activities: deposits, non-deposit lending, savings, shares, payments, e-money, agency, credit reporting
- regulator and delegated authority
- bylaws, licence conditions, directives and internal policy

For this product, Tier 3 SACCOS is the principal target. Tier 4 may also be relevant later.

## 4. Core system domains

### 4.1 Member management

Required:

- member registration
- member ID generation
- branch assignment
- group registration
- KYC data
- membership policy
- member status
- nominee and beneficiary data where required
- member statements and activity history
- member search, filters and export

### 4.2 Shares and savings

Required:

- share products and share capital accounts
- compulsory and voluntary shares
- share withdrawal restrictions
- savings products
- savings deposits and withdrawals
- interest calculation
- collateral hold rules
- savings/deposit reconciliation
- member and product balances

### 4.3 Lending

Required:

- loan products
- loan application and appraisal
- guarantors and collateral
- loan agreement generation
- approval workflow
- disbursement
- repayment schedule generation
- repayment allocation
- fees and penalties
- arrears ageing
- delinquency classification
- provisioning
- restructuring/top-up
- write-off
- recovery
- loan status management
- loan portfolio reports

### 4.4 Accounting

Required:

- chart of accounts
- general ledger
- journal entries and lines
- ledger balances
- accruals and suspense
- reconciliation
- financial statements
- period controls
- audit trail

### 4.5 Transactions

Required:

- teller and GL transactions
- source references
- idempotency
- maker-checker approval
- reversal workflow
- import/export
- cash/bank accounts
- audit events

### 4.6 Reporting and compliance

Required:

- management reports
- regulatory reports
- TCDC reports
- BOT/MFI reports where applicable
- financial statements
- parameter and control reports
- complaint reports
- interest rate, fee and charge disclosures
- report export and audit evidence

## 5. Wakandi CAMS reference

Wakandi CAMS is a useful reference for:

- navigation and page structure
- compact filters and tables
- wizard layout
- row actions
- form organization
- report page patterns

Do not copy proprietary branding, exact text, legal terms or exact layouts. Adapt into AIMSCAMS style, colors and Nunito typography.

## 6. Frappe Lending reference

Frappe Lending is useful for:

- loan product structure
- loan charges and accounting mappings
- repayment schedule types
- interest accrual logic
- collection offset sequences
- repayment validation
- advance/pre-payment handling
- rescheduling/restructuring
- full settlement and write-off handling
- NPA and provisioning concepts
- financial accounting integration

Do not import its architecture blindly. It is ERPNext/Frappe-based and broader than a SACCOS core system. Use it for business-rule comparison and test fixtures.

## 7. Key loan product requirements

A loan product should support:

- product name and code
- status
- loan type
- interest rate and rate type
- interest calculation method
- tenure range and unit
- grace period
- repayment strategy
- multiple disbursement rules
- quick loan flag
- collateral and guarantor settings
- interest accrual configuration
- fees and penalties
- management fee rate and income ledger
- charges with explicit product scope
- accounting mappings
- schedule type
- NPA threshold
- excess amount acceptance
- auto write-off amount
- grace period
- delinquency rules
- BPI recovery method where applicable

## 8. Loan application requirements

The TCDC core system guideline requires capture of:

- applicant full name
- birthdate
- marital status
- place of residence/business
- occupation
- loan purpose
- economic sector
- loan amount requested
- collateral offered
- number of dependents
- place of employment
- current income
- expenses and assets
- other outstanding loans
- multiplier factor
- savings, voluntary shares, time deposits and other collateral
- guarantor details and available guarantee amounts
- collateral documents

Additional controls:

- multiplier factor as per SACCOS loan policy
- 1/3 rule where applicable
- disqualify members below minimum months or shares
- notification to applicant on approved amount within seven days
- top-up/restructuring limits
- defaulter restrictions
- restructuring history

## 9. Approval and disbursement requirements

- approval levels
- approval status
- approval remarks
- loan schedules with qualified amounts
- automated disbursement where configured
- payment modes: internal transfer, cheque, bank, MNO wallet
- repayment schedule generation based on reducing balance method
- disbursement and schedule linkage
- idempotent disbursement posting
- maker-checker separation

## 10. Repayment, delinquency and recovery requirements

- repayment modes: cash, internal transfer, automated deduction, bank transfer, cheque, mobile money
- SMS/email reminders
- partial repayment
- loan clearance
- late penalties
- grace period
- loan classification:
  - current: 0-30 days
  - especially mentioned: 31-90 days
  - substandard: 91-180 days
  - doubtful: 181-365 days
  - loss: more than 365 days
- provisioning:
  - especially mentioned: 10%
  - substandard: 30%
  - doubtful: 50%
  - loss: 100%
- portfolio at risk
- portfolio in arrears
- defaulter handling
- demand letters
- restructuring/top-up
- write-off
- recovery
- retention of defaulted loan history

## 11. Accounting requirements

- flexible chart of accounts with at least five levels
- default CoA delivered with system
- customization of CoA
- code, name and nature of account
- core accounting for shares, savings, deposits
- accounts payable/receivable
- expense management
- fixed assets
- equity and registry
- payroll where applicable
- financial statements:
  - balance sheet / statement of financial position
  - income statement / comprehensive income
  - cash flow statement
  - statement of changes in equity
  - notes and disclosures
- journal book
- bank book
- trial balance
- budget comparison
- maturities list
- transactions list
- unreconciled entries
- GL account balances

## 12. Report requirements

### Credit/loan reports

- list of all loans and positions
- list of disbursed loans
- loans on arrears
- list of guarantors
- list of collaterals
- loan classification report
- aging analysis
- interest accrued
- written-off loans
- sectorial report
- loans by type
- expected repayments
- portfolio at risk
- loan disbursement report
- loan repayment report
- loan schedule report
- active loans
- all loans
- guarantors report
- loan aging
- loan arrears
- loan insurance
- loan officer income
- loan outstanding
- pending applications

### Financial reports

- journal book
- bank book
- trial balance
- comprehensive trial balance
- income statement
- statement of financial position
- cash flow statement
- statement of changes in equity
- notes to accounts
- monthly trial balance
- general ledger book
- cash book
- reconciliation
- corporate tax statement
- owners equity
- assets report

### Standard reports

- member balances
- member activities
- members with dues
- non-active members
- product positions
- members per type
- client list
- member verification
- member statement
- account statement

### Parameter reports

- member types
- loan products
- contribution types
- fees and commission tariff table
- GL/SL categories and COA

### Compliance reports

- TCDC reports
- list of borrowers for apex organization
- SACCOS monthly management report
- monthly complaints report (Form No. 2)
- TCDC Form 16-20
- periodic return pack
- MFI reports where applicable
- BOT reports where applicable

## 13. TCDC/BOT periodic reporting evidence

TCDC periodic questionnaire includes:

- institution identity and contact
- licence number and category
- core capital components
- total assets
- total savings
- total deposits
- other liabilities
- external borrowings
- loan portfolio by gender
- non-performing loans
- products and services
- top five products
- innovation description
- individual members by gender
- group members by gender
- institutions and other beneficiaries
- employees by age and education
- board members by age
- supervisory committee by age
- branches and outlets
- agent banking
- MNO agency services
- ATM connections
- credit information sharing
- taxes paid
- complaints and disputes
- interest rate structure
- inspection and supervision
- external audit opinion
- compliance items

TCDC reporting frequency depends on category. Category A may be quarterly; Category B may be monthly. The exact frequency and form version must be verified against current TCDC/BOT guidance before implementation.

## 14. Non-functional requirements

- module-based architecture
- bilingual English/Kiswahili support
- data export/import CSV, Excel, PDF
- automatic and schedulable backups
- offline/sync capability if required
- deadlock-free design
- archiving
- technical support
- user-friendly UI
- recovery procedures
- data integrity validation
- role-based module access
- unique user accounts and passwords
- password change and complexity policy
- module-based access control
- encryption for communication
- security breach alerts
- session management
- security updates

## 15. Security and governance requirements

- role-based permissions
- branch/institution scope
- maker-checker separation
- audit events
- actor, timestamp, reason, references
- immutable posted journals
- no silent edits to posted records
- reversal and replacement workflow
- secure settings and configuration changes
- configuration audit history

## 16. Current AIMSCAMS Enterprise status

Already strong areas:

- loan product and charge configuration
- loan account snapshots
- transaction posting and approval
- configured management fee terms
- charge validation and persistence
- basic reporting and report pages
- accounting settings and COA
- client registration and wizard work

Remaining high-priority areas:

- remove any remaining hard-coded fee assumptions
- complete management-fee posting ledger reconciliation
- implement configurable loan charges posting
- connect all report pages to verified endpoints
- validate report calculations against actual data
- implement reversal workflow
- implement delinquency, provisioning and NPA automation
- implement savings/share automation
- complete TCDC/BOT compliance reports
- verify migrations and deployment safety
- add golden calculation tests

## 17. Recommended implementation order

1. Finalize fee and charge configuration and posting.
2. Finalize loan disbursement report with pagination, export and reconciliation.
3. Complete loan repayment and arrears reporting.
4. Implement delinquency classification and provisioning.
5. Complete savings and share modules.
6. Complete accounting statements and trial balance.
7. Implement TCDC/BOT compliance reports.
8. Add golden tests and migration verification.
9. Perform security and permission review.
10. Run full regression and UAT.

## 18. Immediate next engineering tasks

- Implement configured management-fee posting and remove the remaining 5% hard-coded behavior.
- Add tests for fee calculation, ledger posting, rounding and reversal.
- Connect LoanDisbursementReportPage to the backend endpoint.
- Add stable export strategy for reports.
- Reconcile disbursement journals with loan balances.
- Review COA repair and accounting settings for financial safety.
- Continue report-by-report verification against actual stored data.
- Add Tanzania-specific report definitions and TCDC form mappings.

## 19. Verification status

This document is a research and planning artifact. It is not legal advice. Exact regulatory provisions, form versions, deadlines, frequencies and reporting obligations must be rechecked against official BOT, TCDC, OAG, PDPC, FIU and TRA sources before release.
EOF
echo done
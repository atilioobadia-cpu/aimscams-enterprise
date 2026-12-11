# AIMSCAMS Enterprise Full System Specification

Date prepared: 2026-12-04
Scope: Full SACCOS/MFI core system specification for AIMSCAMS Enterprise, Tanzania-first.
Status: Planning and implementation guide. This is not legal advice; exact regulatory forms, deadlines, amendments and institution-specific obligations must be verified against official sources before release.

## 1. Product identity

AIMSCAMS Enterprise is a core SACCOS/MFI management system. It is not only a lending system. Lending is one major engine, alongside member management, savings, shares, accounting, transactions, reporting, compliance, governance and security.

Primary reference systems:

- Wakandi CAMS: UI, navigation, wizard, table and report workflow reference only.
- Frappe Lending: lending business-rule and accounting reference only.
- Mifos/Apache Fineract: open-source core banking and regulatory-reporting reference.
- TCDC guidelines: SACCOS system requirements and compliance/reporting reference.
- BOT/TCDC regulations: legal and supervisory requirements.

## 2. Institution and regulatory context

### 2.1 Jurisdiction and institution type

Before applying any rule, establish:

- mainland Tanzania vs Zanzibar
- legal form: registered cooperative/SACCOS, MFI, bank, community group, company, NGO
- tier/category and licence/registration status
- permitted products and activities
- regulator and delegated authority
- bylaws, licence conditions, directives and internal policy

Primary target: Tier 3 SACCOS. Tier 4 community groups may follow later.

### 2.2 Core regulatory obligations

- proper books of accounts and records
- financial year 1 January to 31 December
- annual audited accounts within four months of year end
- display audited financial statements
- internal and external audit
- periodic reports to BOT/TCDC
- onsite/offsite inspection
- reporting forms and frequencies prescribed by BOT/TCDC
- compliance with Cooperative Societies Act and Microfinance Act
- personal data protection
- payment-system rules where payments are integrated
- AML obligations where applicable

## 3. Core system domains

### 3.1 Institution setup

Configurations:

- institution profile
- branches
- default branch
- branch codes
- region/district
- currency
- financial year
- accounting settings
- payment settings
- notification settings
- security settings
- backup settings

Rules:

- every record must be institution-scoped
- branch-scoped users must not see other branches
- default branch must be selectable
- inactive branches must not be used for new transactions

### 3.2 Users, roles and permissions

Configurations:

- users
- roles
- permissions
- branch access
- approval limits
- password policy
- session timeout
- audit trail

Rules:

- role-based module access
- unique user accounts
- password complexity and expiry
- maker-checker separation
- branch-scoped access
- audit of all sensitive changes

### 3.3 Member management

Configurations:

- member types
- membership policy
- client manager assignment
- group registration
- member ID generation
- KYC fields
- nominee/beneficiary fields
- member status

Rules:

- member registration must generate member ID
- branch assignment must be controlled
- member data must be institution-scoped
- member status changes must be audited
- member statements and activity history must be available

### 3.4 Shares

Configurations:

- share products
- share value
- compulsory share rules
- voluntary share rules
- share withdrawal rules
- dividend rules
- GL mappings

Rules:

- compulsory shares may have limits and deadlines
- voluntary shares may be withdrawn subject to policy
- shares used as collateral must not be reused
- dividends must follow AGM and registrar requirements
- share transactions must post to GL

### 3.5 Savings and deposits

Configurations:

- savings products
- deposit products
- interest rates
- interest calculation method
- withdrawal rules
- collateral hold rules
- GL mappings

Rules:

- savings/deposits must reconcile
- collateral-held funds must not be withdrawn
- interest must be calculated using configured method
- transactions must be auditable

### 3.6 Lending

Configurations:

- loan products
- loan application fields
- appraisal rules
- guarantor rules
- collateral rules
- approval levels
- disbursement modes
- repayment schedules
- repayment allocation
- fee and penalty rules
- delinquency rules
- provisioning rules
- restructuring rules
- write-off rules
- NPA threshold
- GL mappings

Rules:

- loan application must capture required regulatory fields
- loan account must snapshot product terms at creation
- charges must be product-scoped
- disbursement must be idempotent
- schedule must be deterministic
- repayment allocation must follow configured strategy
- posted loan transactions must be immutable
- corrections must use reversal/replacement
- arrears and NPA must follow configured classification

### 3.7 Accounting

Configurations:

- chart of accounts
- GL groups and ledgers
- cash/bank accounts
- accounting settings
- inter-branch ledger
- financial year
- tax rates
- accounting basis
- period close

Rules:

- every journal must balance
- posted journals are immutable
- reversals must be controlled
- GL balances must reconcile with subledgers
- financial statements must be generated from posted data

### 3.8 Transactions

Configurations:

- transaction types
- posting lines
- source references
- idempotency keys
- approval workflow
- reversal workflow
- import formats

Rules:

- maker-checker separation
- no duplicate posting
- no posting to closed periods without authorization
- audit every transaction

### 3.9 Reporting

Configurations:

- report parameters
- date ranges
- branch filters
- export formats
- report schedules

Rules:

- reports must be based on posted data
- pagination must be consistent
- exports must match on-screen data
- report definitions must be verified against actual data

### 3.10 Compliance

Configurations:

- regulatory report mappings
- periodic report schedules
- audit evidence
- complaint reporting
- interest rate and fee disclosure

Rules:

- reports must match regulator format
- deadlines must be tracked
- evidence must be retained

## 4. Required configurations by module

### 4.1 Institution configuration

- institution name
- address
- email
- currency symbol and format
- decimal places
- date format
- timezone
- financial year
- licence number
- category

### 4.2 Branch configuration

- branch name
- code
- region
- district
- default flag
- active flag
- ledger code

### 4.3 Product configuration

- loan products
- savings products
- share products
- charges
- fees
- penalties
- interest rates
- GL mappings

### 4.4 Policy configuration

- membership policy
- loan policy
- collateral policy
- guarantor policy
- repayment strategy
- delinquency policy
- provisioning policy

### 4.5 Security configuration

- users
- roles
- permissions
- branch access
- password policy
- session timeout

### 4.6 Accounting configuration

- chart of accounts
- ledgers
- cash/bank accounts
- tax rates
- accounting settings
- inter-branch ledger

## 5. Wakandi CAMS reference

Use Wakandi CAMS for:

- navigation structure
- page layout
- filters and tables
- wizard behavior
- row actions
- report page patterns

Do not copy proprietary branding, exact text, legal terms or exact layouts. Adapt into AIMSCAMS style, colors and Nunito typography.

## 6. Frappe Lending reference

Use Frappe Lending for:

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

## 7. Mifos/Apache Fineract reference

Use Mifos/Fineract for:

- core banking architecture
- loan product accounting mappings
- charge configuration
- regulatory reporting
- GL integration
- report generation patterns

## 8. TCDC/BOT compliance requirements

### 8.1 SACCOS categories

- Category A: quarterly reporting
- Category B: monthly reporting

Exact category and frequency must be verified against current TCDC/BOT guidance.

### 8.2 Periodic reports

- monthly/quarterly periodic return
- TCDC Form 16-20
- monthly management report
- monthly complaints report (Form No. 2)
- loan classification and provisioning schedule
- portfolio at risk
- interest rate, fee and charge disclosure
- ten largest loans
- ten largest depositors
- insider and related-party loans
- register of members
- register of nominees
- collateral register
- loan ledger and guarantor register
- register of board and committee members
- guarantor disclosure statements
- trial balance
- general ledger detail
- budget vs actual
- income statement
- balance sheet
- statement of cash flows
- statement of changes in equity
- notes to financial statements
- monthly management report
- borrowings from apex bodies and banks
- parameter lists
- reporting calendar
- monthly complaints report
- meeting report
- contributions and dividend workbooks

### 8.3 Annual reports

- annual audited accounts
- audit report
- annual performance report
- AGM reporting
- general meeting minutes
- withholding tax reporting

### 8.4 Loan classification and provisioning

- current: 0-30 days
- especially mentioned: 31-90 days
- substandard: 91-180 days
- doubtful: 181-365 days
- loss: more than 365 days

Provisioning:

- especially mentioned: 10%
- substandard: 30%
- doubtful: 50%
- loss: 100%

### 8.5 Other controls

- loan maturity should not exceed 5 years
- multiplier factor as per SACCOS loan policy
- 1/3 rule where applicable
- collateral and guarantor rules
- notification within seven days of approval
- top-up/restructuring limits
- defaulter restrictions
- write-off rules

## 9. Report definitions and verification

Every report must have:

- purpose
- source data
- filters
- calculation rules
- pagination
- export format
- reconciliation
- permission
- test coverage

No report should be marked complete until its data source, scope, calculations, pagination/export and reconciliation are verified.

## 10. Non-functional requirements

- module-based architecture
- bilingual English/Kiswahili support
- data export/import CSV, Excel, PDF
- automatic and schedulable backups
- offline/sync capability if required
- deadlock-free design
- archiving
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

## 11. Security and governance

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

## 12. Current system status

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

## 13. Recommended implementation order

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

## 14. Verification status

This document is a planning and implementation guide. It is not legal advice. Exact regulatory provisions, form versions, deadlines, frequencies and reporting obligations must be rechecked against official BOT, TCDC, OAG, PDPC, FIU and TRA sources before release.
EOF
echo done
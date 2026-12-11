# AIMSCAMS Enterprise Exact Requirements, Calculations and Report Mapping

Date prepared: 2026-12-04
Scope: Exact implementation reference for AIMSCAMS Enterprise, Tanzania-first MFI/SACCOS.
Status: Research-backed specification. Items that require legal or regulator interpretation are marked `PARTIALLY VERIFIED` or `VERIFY BEFORE IMPLEMENTATION`.

## 1. System identity

AIMSCAMS Enterprise is a core SACCOS/MFI platform. Lending is one major engine, alongside member management, shares, savings, accounting, transactions, reporting and compliance.

Primary references:

- Wakandi CAMS: UI and workflow reference only.
- Frappe Lending: lending business-rule and accounting reference.
- Mifos/Apache Fineract: core banking, GL mapping and regulatory-reporting reference.
- TCDC guidelines: SACCOS system requirements and compliance/reporting reference.
- BOT/TCDC regulations: legal and supervisory requirements.

## 2. Exact regulatory sources

- Microfinance Act 2018 (Tier 3 = SACCOS).
- Microfinance (Savings and Credit Cooperative Societies) Regulations 2019.
- Cooperative Societies Act 2013 / revised cooperative legislation.
- TCDC Core SACCOS System acquisition/development guidelines.
- TCDC SACCOS Supervision Handbook 2024.
- TCDC SACCOS annual performance reports and periodic questionnaire.
- National financial reporting standards and audit requirements.
- Personal Data Protection Act 2022.
- National Payment Systems Act where payments are integrated.
- Anti-Money Laundering Act where applicable.

## 3. Exact institution setup

Required fields:

- institution name
- address
- email
- currency symbol and format
- decimal places
- date format
- timezone
- financial year start/end
- licence number
- category
- default branch
- active status

Rules:

- all records institution-scoped
- branch-scoped users cannot access other branches
- inactive branches cannot be used for new transactions

## 4. Exact users, roles and permissions

Required:

- user account
- role
- permission
- branch access
- approval limit
- password policy
- session timeout
- audit events

Rules:

- role-based module access
- unique user accounts
- password complexity and expiry
- maker-checker separation
- branch-scoped access
- audit of sensitive changes

## 5. Exact member management

Required fields:

- member ID
- full name
- branch
- membership policy
- joining date
- reference number
- client manager
- group
- gender
- date of birth
- nationality
- marital status
- phone
- email
- physical location
- national ID
- tax number
- address fields
- employment fields
- status
- KYC status

Rules:

- member ID must be generated
- branch assignment must be controlled
- member data must be institution-scoped
- member status changes must be audited
- member statements and activity history must be available

## 6. Exact share configuration

Required fields:

- share product
- share value
- compulsory share rules
- voluntary share rules
- withdrawal rules
- dividend rules
- GL mappings

Rules:

- compulsory shares may have limits and deadlines
- voluntary shares may be withdrawn subject to policy
- shares used as collateral must not be reused
- dividends must follow AGM and registrar requirements
- share transactions must post to GL

## 7. Exact savings and deposit configuration

Required fields:

- savings product
- deposit product
- interest rate
- interest calculation method
- withdrawal rules
- collateral hold rules
- GL mappings

Rules:

- savings/deposits must reconcile
- collateral-held funds must not be withdrawn
- interest must be calculated using configured method
- transactions must be auditable

## 8. Exact loan product configuration

Required fields:

- product name
- product code
- status
- loan type
- interest rate
- interest rate type
- interest calculation method
- tenure min/max
- tenure unit
- grace period
- interest on grace period
- multiplier on savings
- multiplier on shares
- notification days
- grace period before arrear
- overdue notification days
- days before NPA
- after default notification days
- loan provisioning
- multiple disbursements
- multiple loans
- quick loan
- exclude holidays
- fixed yearly interest
- configure type
- accrual term
- accrue after maturity
- cap on principal
- repayment strategy
- advance payment strategy
- advance payments adjustment
- pre-closure interest calculation
- recalculate interest on repayment
- recalculate interest on accrual
- interest compounding on
- guarantors
- minimum guarantors
- collateral type
- collateral ratio
- charges
- management fee rate
- management fee ledger
- charges with product scope

Rules:

- loan product must be institution-scoped
- charges must be product-scoped
- management fee must be configured with active income ledger
- product edits must not overwrite existing charges
- product edits must preserve fee terms unless explicitly changed
- product changes must be audited

## 9. Exact loan application fields

Required fields:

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
- guarantor details
- available guarantee amount
- collateral documents
- appraisal recommendation
- approval status
- approval remarks
- loan schedule with qualified amounts

Rules:

- multiplier factor as per SACCOS loan policy
- 1/3 rule where applicable
- disqualify members below minimum months or shares
- notification within seven days of approval
- top-up/restructuring limits
- defaulter restrictions
- restructuring history

## 10. Exact loan schedule calculation

### 10.1 Current implementation

Current system uses weekly schedule with reducing balance.

Formula:

- monthlyRate = InterestRate / 100
- if rate type contains year/annual: monthlyRate /= 12
- period rate for each installment = sum of monthlyRate / daysInMonth for each day in the period
- growth = product of (1 + periodRate)
- discountedPayments = sum of suffix products
- paymentMinor = round(principalMinor * growth / discountedPayments)
- interest = round(remainingPrincipal * periodRate)
- principal = paymentMinor - interest, except last installment = remainingPrincipal

### 10.2 Required improvements

- support monthly, weekly, daily and custom frequencies
- support flat rate
- support reducing balance with equal installment
- support reducing balance with equal principal
- support grace period
- support BPI recovery method
- support cyclic day of month
- support minimum days between disbursement and first repayment
- support excess amount acceptance
- support auto write-off
- support day-count conventions: Actual/365, Actual/Actual, 30/360, 30/365, Actual/360

## 11. Exact repayment allocation

Current allocation order is configurable by repayment strategy string.

Required:

- charges, interest, principal order
- principal, interest, charges order
- interest, principal, charges order
- partial payment
- overpayment
- advance payment
- prepayment
- rescheduling
- restructuring
- early settlement
- reversal

Rules:

- allocation must match schedule
- partial payment must update installments
- overpayment must be handled
- repayment quote must be deterministic
- repayment must be idempotent

## 12. Exact management fee calculation

Current configured fee:

- ratePercent stored on loan account
- ledgerId stored on loan account
- feeMinorUnits = round(approvedPrincipalMinorUnits * ratePercent / 100)
- fee posted to saved income ledger
- cash line = principal - fee
- principal line = principal
- management fee line = fee

Rules:

- fee must be calculated from saved terms
- fee must be posted to saved ledger
- ledger must be active and income
- fee must be revalidated at approval
- no hard-coded 5% fallback

## 13. Exact loan charges

Current charge model:

- charge name
- charge fee type
- component
- value
- payment mode
- payment upon loan repayment

Rules:

- charges must be product-scoped
- charge value cannot be negative
- charges must not be posted until mappings are approved
- charges must be copied to loan account
- product changes must not rewrite loan charges

## 14. Exact delinquency classification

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

Rules:

- classification must be calculated from days past due
- provisioning must be calculated from classification
- NPA threshold must be configurable
- portfolio at risk must be calculated

## 15. Exact accounting mappings

Required mappings:

- fund source
- loan portfolio
- interest on loan
- income from interest
- income from fees
- income from penalties
- write-off expense
- goodwill credit
- overpayment liability
- transfers in suspense
- interest receivable
- fee receivable
- penalty receivable
- charge-off expense
- charge-off fraud expense
- income from charge-off interest
- income from charge-off fees
- income from charge-off penalties
- losses written off

Rules:

- cash vs accrual basis must be configurable
- journal entries must balance
- posted journals are immutable
- reversals must be controlled

## 16. Exact report definitions

### 16.1 Loan reports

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

### 16.2 Financial reports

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

### 16.3 Standard reports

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

### 16.4 Parameter reports

- member types
- loan products
- contribution types
- fees and commission tariff table
- GL/SL categories and COA

### 16.5 Compliance reports

- TCDC reports
- list of borrowers for apex organization
- SACCOS monthly management report
- monthly complaints report (Form No. 2)
- TCDC Form 16-20
- periodic return pack
- MFI reports where applicable
- BOT reports where applicable

## 17. Exact TCDC periodic report fields

Institution identity:

- name of SACCOS
- region
- district
- category
- address
- contact person
- position
- mobile number
- license number
- licence category

Financial:

- core capital
- total members share
- statutory reserves
- retained earnings
- donation
- grants
- total core capital
- total assets
- total savings
- total deposit
- total liabilities other than savings, deposit and external borrowing
- total external borrowings

Loan portfolio:

- total loans portfolio
- loans issued to males
- loans issued to females
- non-performing loans

Products and services:

- top 5 products and services
- innovation description

Membership:

- individual members male/female
- total individual members
- groups male/female
- total group members
- institutions
- other beneficiaries

Employees:

- age ranges
- education level
- total employees

Board:

- age ranges
- total board members

Supervisory committee:

- age ranges
- total supervisory committee

Branches and outlets:

- number
- location

Agent banking:

- bank name
- number of agency services
- location

MNO agency services:

- MPESA
- Tigo-PESA
- Airtel Money
- Halo Pesa
- T-Pesa

ATM:

- bank name
- number of ATM
- location

Credit information sharing:

- credit bureau name
- number of transactions shared
- value of transactions shared
- total cost

Taxes:

- PAYE
- SDL
- WCF
- NSSF
- VAT
- withholding tax
- corporate tax
- other taxes
- another levy
- total taxes paid

Employer non-remittance:

- employer name
- nature of employer
- reasons for non-remittance

ICT services:

- ICT service provider
- ICT system used
- number of years contracted
- challenges
- recommendations

Investments:

- government bonds
- treasury bills
- fixed deposit reserve
- land
- building
- shares
- agent banking
- MNO agency
- other investments
- total SACCOS investment

CSR:

- nature of service
- number of beneficiaries
- total value incurred

Seminars and workshops:

- board members
- management
- members
- nature of seminar
- participants
- total cost
- location

Complaints and disputes:

- claims and refund of savings/deposits/share transfer
- delayed deceased payment/pension
- elections/electoral processes
- failure to pay dividends and interest on time
- guarantors and guarantees for loans
- irregular deduction of deposit
- loans and loan issuance
- non-remittance/statements
- penalties charge
- interest rate charged

Interest rate structure:

- reducing balance method min/max
- straight line method min/max

Inspection and supervision:

- number of inspections conducted
- number of inspection reports received

External audit:

- type of audit opinion
- auditor's opinion

## 18. Exact non-functional requirements

- module-based architecture
- bilingual English/Kiswahili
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

## 19. Exact security and governance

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

## 20. Verification status

This document is a planning and implementation guide. It is not legal advice. Exact regulatory provisions, form versions, deadlines, frequencies and reporting obligations must be rechecked against official BOT, TCDC, OAG, PDPC, FIU and TRA sources before release.
EOF
echo done
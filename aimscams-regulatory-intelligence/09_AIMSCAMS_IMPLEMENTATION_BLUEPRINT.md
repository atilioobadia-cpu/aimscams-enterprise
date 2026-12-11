# AIMSCams implementation blueprint

Status: research in progress. This file translates verified and partially verified requirements into an AIMSCams implementation blueprint. It does not change code, database, or configuration. It is not legal or accounting advice.

Last updated: 2026-12-04

## Scope

This file covers:

- Requirement-to-module mapping.
- Backend service boundaries.
- Data model boundaries.
- Calculation engine boundaries.
- API boundaries.
- UI workflow boundaries.
- Accounting impact.
- Reporting impact.
- Audit requirements.
- Security requirements.
- Test requirements.
- Evidence source mapping.
- Implementation priority.
- Outstanding decisions.

## Evidence rule used here

- `VERIFIED` means the source text and citation were directly reviewed.
- `PARTIALLY VERIFIED` means an official source exists, but the full instrument or applicability has not yet been reviewed.
- `UNKNOWN` means the current source or rule has not been established.
- `CONFLICTING` means official sources disagree or the effective source cannot be determined.

No implementation requirement is stated as final unless its evidence and applicability are verified.

## Architecture direction

Based on the AIMSCams Enterprise codebase and the regulatory findings, the system should use a modular monolith with clear domain boundaries:

1. Institution configuration.
2. Membership.
3. Savings and shares.
4. Credit and loan origination.
5. Loan servicing.
6. Transaction processing.
7. Financial accounting.
8. Regulatory reporting.
9. Collections.
10. Compliance.
11. Audit.
12. Integration and imports.

Financial transactions must use atomic processing, idempotency, maker-checker authorization, immutable audit history, and controlled reversal. Loan balances and the general ledger must not become inconsistent. Unposted transactions must not affect posted financial reports.

## Current AIMSCams implementation evidence

Current code reviewed read-only:

- `backend/Access/LoanScheduleCalculator.cs`
- `backend/Transactions/TransactionPostingService.cs`
- `backend/Seeding/ConfigurationSeeder.cs`
- `backend/Seeding/ConfigurationSeedData.cs`
- `backend/Access/LoanAccount.cs`
- `backend/Access/LoanAccountService.cs`
- `backend/Reporting/DashboardMembers.cs`
- `backend/Reporting/DashboardReports.cs`

Observed implementation behavior:

- Loan schedules are calculated deterministically from approved product terms.
- Weekly schedules use a specific equal-installment reducing-balance method.
- Repayment allocation requires an explicit repayment strategy string.
- Transactions are created as drafts, submitted, then posted by a different authorized checker.
- Posting writes a journal and updates ledger balances in one transaction boundary.
- Idempotency keys and source references are enforced.
- Every posting line must use an active ledger from the approved chart of accounts.
- Debit and credit amounts must balance.
- Branch scope is enforced before transaction creation.
- Audit events are recorded for transaction creation and posting.
- Configuration seeding is idempotent and never updates existing values.
- The COA is seeded from an approved configuration manifest.

This is implementation evidence only. It does not establish regulatory compliance.

## Requirement-to-module mapping

| Requirement area | Domain module | Backend service boundary | Data model boundary | Calculation engine | API boundary | UI workflow | Accounting impact | Reporting impact | Audit requirement | Security requirement | Test requirement | Evidence source | Priority | Outstanding decision |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Institution and branch management | Institution configuration | `OrganisationSettingsService`, `BranchService` | Organisation, Branch, BranchScheduleDay, BranchSpecialDate | None | Settings endpoints | Institution and branch setup | Institution and branch dimensions | Branch reports | Audit events | Branch scope | Scope tests | `01_REGULATORY_FRAMEWORK.md` | High | Jurisdiction and licence applicability |
| Users, roles, and permissions | Identity and access | `UserManagementService`, `RoleManagementService`, `AccountSecurityService` | StaffUser, RoleAccessGrant, UserBranchAccess, AccountSecurityState | None | Access endpoints | User and role management | None | Access reports | Audit events | Maker-checker, branch scope | Access tests | `01_REGULATORY_FRAMEWORK.md` | High | Role matrix |
| Member management | Membership | `ClientService` | Client, ClientBranchScopeService | None | Client endpoints | Member registration and KYC | Member dimension | Member reports | Audit events | Branch scope, data protection | Member tests | `01_REGULATORY_FRAMEWORK.md` | High | KYC requirements |
| Groups | Membership | `ClientService` | Client, group references | None | Client endpoints | Group registration | Group dimension | Group reports | Audit events | Branch scope | Group tests | `01_REGULATORY_FRAMEWORK.md` | Medium | Group rules |
| Savings and deposits | Savings and shares | `SavingsAccountService`, `SavingsProductService` | SavingsAccount, SavingsProduct, SavingsProductCharge | Interest calculation | Savings endpoints | Savings account management | Savings subledger and GL | Savings reports | Audit events | Branch scope | Savings tests | `01_REGULATORY_FRAMEWORK.md` | High | Interest method |
| Share capital | Savings and shares | `SavingsAccountService` or share service | Share account, share product | Dividend calculation | Share endpoints | Share management | Share subledger and GL | Share reports | Audit events | Branch scope | Share tests | `01_REGULATORY_FRAMEWORK.md` | Medium | Dividend rules |
| Loan products | Credit and loan origination | `LoanProductService`, `InterestRateService` | LoanProduct, InterestRate, ManagementFeeConfiguration | Product terms | Settings endpoints | Loan product setup | Product dimension | Product reports | Audit events | Configuration approval | Product tests | `01_REGULATORY_FRAMEWORK.md` | High | Product policy |
| Loan applications | Credit and loan origination | `LoanApplication` service | LoanApplication, LoanApplicationDocument | Eligibility and affordability | Loan application endpoints | Application wizard | None or application accounting | Application reports | Audit events | Maker-checker | Application tests | `01_REGULATORY_FRAMEWORK.md` | High | Application fields |
| Loan approval | Credit and loan origination | Approval service | Loan, LoanApplication | None | Approval endpoints | Approval workflow | None | Approval reports | Audit events | Maker-checker | Approval tests | `01_REGULATORY_FRAMEWORK.md` | High | Approval matrix |
| Loan account creation | Loan servicing | `LoanAccountService` | LoanAccount, LoanScheduleInstallment | Schedule calculation | Loan account endpoints | Loan account creation | Loan subledger and GL | Loan reports | Audit events | Branch scope | Loan account tests | `01_REGULATORY_FRAMEWORK.md` | High | Schedule method |
| Disbursement | Loan servicing | `LoanAccountService` or disbursement service | LoanAccount, LoanScheduleInstallment, FinancialTransaction | Disbursement validation | Disbursement endpoints | Disbursement workflow | Loan and cash GL | Disbursement reports | Audit events | Maker-checker | Disbursement tests | `01_REGULATORY_FRAMEWORK.md` | High | Disbursement rules |
| Repayment schedules | Loan servicing | `LoanScheduleCalculator` | LoanScheduleInstallment | Schedule calculation | Schedule endpoints | Schedule view | None | Schedule reports | Audit events | Branch scope | Schedule tests | `02_FINANCIAL_FORMULAS.md` | High | Formula and rounding |
| Interest calculations | Loan servicing | Interest service | LoanAccount, LoanScheduleInstallment | Interest calculation | Interest endpoints | Interest view | Interest income GL | Interest reports | Audit events | Branch scope | Interest tests | `02_FINANCIAL_FORMULAS.md` | High | Interest method |
| Repayments | Loan servicing | `TransactionPostingService` or repayment service | FinancialTransaction, LoanScheduleInstallment | Repayment allocation | Repayment endpoints | Repayment workflow | Loan and cash GL | Repayment reports | Audit events | Maker-checker | Repayment tests | `02_FINANCIAL_FORMULAS.md` | High | Allocation order |
| Penalties and fees | Loan servicing | Fee and penalty service | LoanAccount, FinancialTransaction | Penalty and fee calculation | Fee endpoints | Fee workflow | Fee income GL | Fee reports | Audit events | Branch scope | Fee tests | `02_FINANCIAL_FORMULAS.md` | Medium | Penalty rules |
| Arrears and collections | Collections | Arrears service | LoanAccount, LoanScheduleInstallment | Delinquency calculation | Arrears endpoints | Collections workflow | None | Arrears reports | Audit events | Branch scope | Arrears tests | `02_FINANCIAL_FORMULAS.md` | High | Delinquency thresholds |
| Restructuring | Loan servicing | Restructuring service | LoanAccount, LoanScheduleInstallment | Schedule recalculation | Restructuring endpoints | Restructuring workflow | Restructuring GL | Restructuring reports | Audit events | Maker-checker | Restructuring tests | `02_FINANCIAL_FORMULAS.md` | Medium | Restructuring rules |
| Write-off and recovery | Loan servicing | Write-off service | LoanAccount, FinancialTransaction | Write-off calculation | Write-off endpoints | Write-off workflow | Write-off and recovery GL | Write-off reports | Audit events | Maker-checker | Write-off tests | `02_FINANCIAL_FORMULAS.md` | Medium | Write-off rules |
| Cash and teller operations | Transaction processing | `TransactionPostingService` | FinancialTransaction, CoaLedger, AuditEvent | None | Transaction endpoints | Teller workflow | Cash and bank GL | Cash reports | Audit events | Branch scope, maker-checker | Transaction tests | `04_ACCOUNTING_AND_GL_SPECIFICATION.md` | High | Cash controls |
| General ledger and accounting | Financial accounting | `CoaService`, `AccountingSettingsService`, `FinancialYearService` | CoaGroup, CoaLedger, FinancialYear, AccountingSettings | None | Accounting endpoints | Accounting setup | GL core | Financial statements | Audit events | Configuration approval | Accounting tests | `04_ACCOUNTING_AND_GL_SPECIFICATION.md` | High | COA and journals |
| Financial statements and regulatory reports | Regulatory reporting | Reporting service | Report definitions | Report calculations | Reporting endpoints | Report views | Report GL | Regulatory reports | Audit events | Report access | Report tests | `05_REPORTING_SPECIFICATION.md` | High | Templates and deadlines |
| Audit trail and reconciliation | Audit | Audit and reconciliation service | AuditEvent, reconciliation records | Reconciliation calculations | Audit endpoints | Audit views | Reconciliation GL | Audit reports | Audit events | Audit access | Audit tests | `04_ACCOUNTING_AND_GL_SPECIFICATION.md` | High | Reconciliation rules |
| Data imports and exports | Integration and imports | `TransactionImportService` | ImportBatch, FinancialTransaction | Validation | Import endpoints | Import workflow | Import GL | Import reports | Audit events | Branch scope | Import tests | `01_REGULATORY_FRAMEWORK.md` | Medium | Import validation |
| Compliance | Compliance | Compliance service | Compliance records | Compliance checks | Compliance endpoints | Compliance views | Compliance GL | Compliance reports | Audit events | Compliance access | Compliance tests | `01_REGULATORY_FRAMEWORK.md` | High | Compliance rules |
| Integration | Integration and imports | Integration service | Integration records | None | Integration endpoints | Integration views | Integration GL | Integration reports | Audit events | Integration access | Integration tests | `01_REGULATORY_FRAMEWORK.md` | Medium | Integration scope |

## Traceability status

`data/requirements-traceability-matrix.csv` currently has 11 requirement rows. It is a bounded working matrix, not complete traceability: multiple service, UI, accounting, reporting, audit and test mappings remain unverified or generic. Reconcile those mappings with the current checkout and verified requirements before implementation. Static current-code findings are in [10_CURRENT_IMPLEMENTATION_AUDIT.md](10_CURRENT_IMPLEMENTATION_AUDIT.md). Do not infer that generic service or endpoint names were confirmed by this audit.

Each requirement must be traced to:

- Requirement ID.
- Business capability.
- Institution type.
- Domain module.
- Backend service.
- Data model.
- Calculation engine.
- API.
- UI workflow.
- Accounting impact.
- Reporting impact.
- Audit requirements.
- Security requirements.
- Tests.
- Evidence source.
- Implementation priority.
- Outstanding decisions.

## Unresolved implementation items

Owner decisions are now recorded in [owner-decisions.md](owner-decisions.md): Mainland jurisdiction, the existing COA as authoritative, per-product saved settings as the term source, per-transaction ledger selection, and the approved synthetic four-week test scenario. These decisions allow implementation work that consumes those sources and safely blocks missing/unsupported settings.

The following gates still affect the relevant high-risk or compliance-sensitive features:

1. Exact Mainland institution tier, licence and delegated supervisor are not evidenced.
2. Saved product settings and their completeness have not been inspected from the running database; some configured methods/components are unsupported by the current code.
3. Applicable accounting framework, Finance/auditor-approved event treatment and reconciliation tolerances remain open.
4. Current TCDC templates and filing calendars remain unavailable for exact report form implementation.
5. Report formulas and several dashboard data sources remain incomplete, as listed in `10_CURRENT_IMPLEMENTATION_AUDIT.md` and `report-query-catalogue.md`.
6. Role grants, workflow state transitions and notifications need implementation-specific mapping and verification.
7. Golden fixture is synthetic and approved only for the described scenario; it has not been executed. Product-specific expected results still depend on the saved product values and approved accounting treatment.
8. The current code has a static gap audit, but runtime, database state, UI/browser behavior and transaction failure/concurrency behavior have not been verified.

## Next implementation blueprint work

1. Apply the owner decisions as bounded implementation inputs; do not wait on a second approval for those choices.
2. Obtain documentary evidence for exact institution tier/licence and delegated supervisor.
3. Inventory existing product and COA values read-only before wiring new behavior; preserve the COA.
4. Obtain Finance/auditor confirmation for framework, journal treatment and reconciliation tolerances.
5. Obtain current TCDC templates and deadlines before implementing regulatory-form screens.
6. Expand and verify the existing requirements traceability matrix.
7. Map each requirement to current AIMSCams modules, entities, services, endpoints, UI, tests, and gaps.
8. Define calculation engine versioning and explicit validation for missing/unsupported product settings.
9. Define reporting and regulatory submission boundaries.
10. Define security, audit and verification boundaries.

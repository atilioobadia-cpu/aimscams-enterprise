# Policy reference field contracts - verified capture inventory

Date: 2026-12-12
Scope: visual field/section evidence only; not institution configuration or legal applicability.

## Evidence sources inspected

| Surface | Read-only capture | Evidence established |
|---|---|---|
| Membership Policy create | F:\Wakandi\settings-policies-membership-policy-create\FULL.png | Sections, visible field labels, required markers, fee row, final actions. |
| Membership Policy Individual edit | F:\Wakandi\settings-policies-membership-policy-1-edit\FULL.png | Individual variant and Self Onboarding/verification controls. |
| Membership Policy Group edit | F:\Wakandi\settings-policies-membership-policy-2-edit\FULL.png | Group-only settings and field labels. |
| Credit Product Policy edit | F:\Wakandi\settings-policies-credit-product-policy-5-edit\01-09 captures | Accordion sections and Terms, Settings, Repayment, Interest, Income, Quick Loan, Loan Stages/Application, Accounting Setting panels. |
| Credit Product Policy list/detail | F:\Wakandi\settings-policies-credit-product-policy\FULL.png and F:\Wakandi\settings-policies-credit-product-policy-5\FULL.png | List/detail context, tabs, approval status and approval-list presentation. |

The prior partial E-009 summary incorrectly left policy sections wholly unverified.

## Membership Policy field inventory

Shared fields:
- Basic Details: Name (required), Member Type (required; Individual or Group observed), Description.
- Next of Kin: Minimum Next of Kin (required), Maximum Next of Kin (required).
- Member Dormancy: Dormant Days (required), Allow Withdraw, Auto Active Upon Deposit.
- Allow Minors: Allow Minors.
- Mandatory Savings: Enable Mandatory Savings.
- Mandatory Shares: Enable Mandatory Shares.
- Membership Policy Fees: repeatable row; Fee Type (required), Charges Type (required), Amount (TSh, required), Auto Debit, Apply To Migrated Members; Add Fee.
- Member Activation: Enable Member Verification Required, Verification Type (when enabled), Allow Deactivate or Exit.
- Mandatory Credit Products: Enable Credit Product Mapping.
- Final actions: Cancel/Submit on create; Cancel/Update on edit.

Individual-only: SelfOnboardingPolicy is present in the Individual edit variant.

Group-only: Group Type (required), Minimum Number Of Members (required), Maximum Number Of Members (required), Minimum Number Of Signatories (required), Minimum Share Required (required), Allow Member In Multiple Groups.

The captures establish labels and visible required markers. They do not establish full dropdown option sets or all subfields revealed by enabling each mandatory-product toggle. Those values must come from actual institution product/charge records and approved settings.

## Credit Product Policy field inventory

Basic Details: Active, Name (required), Loan Type, Description.

Terms: Minimum Loan Amount (required), Maximum Loan Amount (required), Tenure Period (required), Allow Frequency Override, Minimum Tenure (required), Maximum Tenure (required), Grace Period, Interest On Grace Period, Multiplier On Savings, Multiplier On Shares.

Settings: Before Due Date Notification Days, Number of Grace Period Before Moving Into Arrear, Over Due Date Notification Days, Number Of Days Before Becoming NPA, After Default Notification Days, Provisioning Name, Enable Multiple Disbursements (Loan Tranche), Exclude holidays on arrears, Enable Multiple Loans.

Repayment: Repayment Strategy, Advance Payment Strategy, Advance Payments Adjustment, Automatic Overpayment Adjustment, Auto Debit, Recalculate Interest On Accrual, Recalculate Interest On Repayment, Gradual guarantor fund release on repayment, Balloon Payment.

Interest: Interest Rate (required), Interest Rate Calculation Method (required), Period Type (required), Allow Interest Rate Override, Allow Interest Method Override, Fixed Yearly Interest.

Income: Configure Type (required), Accrual Interest Calculation Term (required), Accrue Interest After Maturity.
Quick Loan: Quick Loan.

Loan Stages: the 2026-12-12 screenshots captured Application, KYC & Documentation, Guarantor & Collateral, Eligibility & Credit Verification, Fee & Payments, Sanctions & Approval, and Disbursement tabs. The newer 2026-12-14 live policy detail showed five listed stages; see the live refresh below for the current observed set.

Accounting Setting: six required mapping rows, each with General Ledger Code and Type: Loan Portfolio Account; Accrued Account; Income From Interest; Expenses Losses Written Off; Overpayment Account; Loan Suspense Account. Example codes/names in the reference are not approved AIMSCAMS mappings.

Detail tabs additionally name Terms, Settings, Interest, Repayments, Guarantors and Collateral, Loan Charges, Loan Stages, Accounting Setting. Captures do not expose every field in Guarantors and Collateral, all Loan Charges inputs, every stage-tab body, all lookup domains, or approval transitions. Local JSON schema is not independent reference evidence.

## Evidence boundary and implementation consequence

- Verified: section/field labels, Membership Policy Individual/Group variants, six accounting rows, visible required markers, visible final actions.
- Not verified: Credit Product Policy create-specific behavior (detailed wizard captures are Edit), conditional subfields after toggles, complete lookup options, every stage-tab body, approval transitions, institution-approved loan/account values.
- Regulatory tier: the owner decision selects Mainland Tanzania as jurisdiction and Tier 3 SACCOS as a design target only. Project evidence does not establish the institution's legal form, licence, tier, or delegated supervisor. Keep tier-specific enforcement disabled until institution-profile evidence establishes applicability.
- Never copy sample rates, amounts, terms, ledger codes, approval names, or statuses from screenshots into institution configuration.

## Existing AIMSCAMS gap mapped to evidence

Membership Policy persists legacy basic fields but not all Group Settings, minor eligibility, mandatory product choices/amounts, fee rows, exit behavior, or credit-product mappings. Credit Product Policy persists a JSON object, while its editor does not expose/validate every captured section and its backend checks only basic JSON shape/status. Reference evidence is now catalogued; remaining work is implementation and focused tests using real institution lookups and leaving unverified rule values unset.


## Implementation status update (2026-12-13)

The Credit Product Policy editor now renders the captured scalar fields in Basic Details, Terms, Settings, Repayment, Interest, Income and Quick Loan. Approved/Active saves are server-validated for the visible required scalar fields, numeric types, nonnegative amount/tenure/rate and minimum/maximum ordering. This does not close the unverified domain items above: conditional controls, enum values, all Loan Stage tab bodies, charge/accounting row semantics, and institution-specific GL mappings remain unverified. The Membership Policy create form still does not persist or expose every captured section; its full field contract remains open.

## Implementation update (2026-12-13)

- Membership policy configuration is now stored as JSONB on the membership policy record and returned by the list API as `configuration`, matching the UI contract. Create/update persist group settings, minor allowance, mandatory savings/shares product IDs and amounts, fee rows, exit behavior and credit-product mapping. Existing scalar columns remain the source for legacy member type, next-of-kin, dormancy and activation fields. Updates that omit configuration preserve the prior JSON; Group policies cannot be saved without group settings.
- Membership configuration validation enforces required group values, whole-number member/signatory counts, signatories not exceeding maximum group size, boolean flags, and required amounts/fee fields. Mandatory savings/share product references must resolve within the current institution.
- Approved/Active credit policies require the six captured accounting rows and the five required stages in the current live reference: Application, KYC & Documentation, Guarantor & Collateral, Eligibility & Credit Verification, and Sanctions & Approval. Fee & Payments and Disbursement remain supported optional stages. Duplicate/unknown values are rejected, and accounting codes are validated against the institution chart of accounts.
- Focused WSL verification: backend build succeeded; policy validator plus persistence endpoint tests passed **32/32**; frontend TypeScript typecheck passed. The persistence tests exercise create/list/update round-trip and reject cross-institution product and COA references. The full backend suite and live-browser review were not run in this pass.
- Migration `20261213150000_AddMembershipPolicyConfiguration` is present but has not been applied to the live/dev database. Deploying this schema change requires applying the migration in the intended environment.
- The visible field/section inventory is implemented, but reference material still does not establish all conditional Credit Product Policy subfields, complete dropdown domains, detailed contents of every stage tab, or the institution-approved accounting treatment for each policy mapping. Those values remain unset/unconstrained where evidence is absent rather than guessed.
- Mainland Tanzania is the approved jurisdiction and Tier 3 SACCOS is the recorded design target. The institution's actual legal form, licence, tier and supervisory assignment are not evidenced in the repository. Regulatory applicability remains fail-closed; no tier-specific behavior or compliance claim is enabled by this implementation.


## Live reference refresh (2026-12-14)

The authenticated live Policies pages were inspected after the 2026-12-12 screenshot inventory. This live view supersedes the older stage-count statement above. These values are reference evidence for preparing institution-scoped Drafts; they do not make the institution's policies Approved or replace local product, role, or COA records.

### Membership policies

Two reference policies were listed: `GROUP POLICY` (Group) and `INDIVIDUAL` (Individual). Both showed Savings No, Shares No, Fees No, Member Activation Yes, Self Onboarding No, and Approved status. Details showed manual verification required, 365 dormant days, withdrawal allowed, and activation upon deposit. Group next-of-kin limits were 1–4; Individual limits were 1–2.

The Group editor showed Group Type `Others`, minimum members 1, maximum members 15, minimum signatories 1, minimum share 0, and multiple-group membership disabled. Individual member login was enabled. The Group member-login state was not verified and must stay unset. Both had no configured fee rows; mandatory savings/shares and credit-product mapping were disabled; minors were not allowed; deactivate/exit was allowed.

### Credit policy list values

| Policy | Loan type | Rate | Amount range (TSh) | Tenure |
| --- | --- | --- | --- | --- |
| ASSET FINANCING | Business Individual Loans | 3.5% per Month | 100,000–20,000,000 | 4–96 Months |
| EMERGENCY LOAN | Emergency Loans | 3.5% per Month | 50,000–10,000,000 | 1–24 Months |
| STAFF LOAN | Emergency Loans | 3.5% per Month | 100,000–20,000,000 | 1–24 Months |
| BUSINESS LOAN | Business Individual Loans | 3.5% per Month | 500,000–10,000,000 | 4–96 Weeks |
| HOUSING LOAN | Housing Microfinance Loans | 3.5% per Month | 500,000–20,000,000 | 1–180 Months |

Interest detail inspected for all five: fixed 3.5% monthly, reducing balance with equal installments, fixed yearly interest No, accrual income, accrue on due date, and no accrual after maturity. Repayment strategy was `Charges, Interest and Principal`; adjust next installment; running balance shown; schedule hidden; accrual recalculation off. Staff differed with advance-payment strategy `Principal` and repayment recalculation on; the other four used `Charges, Interest and Principal` for advance payments and repayment recalculation off.

All five showed zero for the before-due, grace-before-arrear, overdue-notification, NPA-days, and after-default notification settings; multiple disbursements, multiple applications, and quick loan were disabled. Provisioning and holiday-exclusion detail appeared N/A and remain unset in AIMSCAMS pending a local configured selection.

All five showed two charge rows:

| Payment mode | Charge | Type/criteria | Frequency | Component | Value |
| --- | --- | --- | --- | --- | --- |
| Payment Upon Processing And Disbursement | LOAN MANAGEMENT FEE | Percentage / Percentage | N/A | Loan Amount | 5% |
| Payment Upon Delayed Repayment | LOAN PENALTY | Percentage / Percentage | Weekly | Current Due Principal And Interest | 0.5% |

The live details showed these five loan stages: Application; KYC & Documentation; Guarantor & Collateral; Eligibility & Credit Verification; Sanctions & Approval. Fee & Payments was not present in this live detail; Disbursement was an editor tab and was unchecked for Asset Financing. The older captured seven-stage inventory remains historical field evidence, not a current required-stage set.

The four non-Application stage roles were LoanOfficer, CreditOfficer, Accountant, Managing Director for Asset Financing, Emergency, Staff and Housing; Business Loan used Admin for each. Default assignee and descriptions showed N/A. Only Asset Financing's Application role was directly verified as LoanOfficer; other Application roles remain unset. Stage roles are imported only when a matching institution role exists.

### Live accounting mappings

Each policy exposed six mapping rows. The following reference codes were visible. AIMSCAMS resolves a code only when exactly one active local ledger of the matching group type exists; no new ledger is created. An unresolved mapping stays blank.

| Policy | Portfolio (Assets) | Accrued (Assets) | Interest income (Income) | Write-off expense (Expense) | Overpayment (Liablities, reference label) | Suspense (Assets) |
| --- | --- | --- | --- | --- | --- | --- |
| ASSET FINANCING | 1201 | 1505 | 4001 | 5004 | 2004 | 1206 |
| EMERGENCY LOAN | 1202 | 1505 | 4002 | 5004 | 2004 | 1206 |
| STAFF LOAN | 1205 | 1505 | 4005 | 5004 | 2004 | 1205 |
| BUSINESS LOAN | 1203 | 1505 | 4004 | 5004 | 2004 | 1206 |
| HOUSING LOAN | 1204 | 1505 | 4003 | 5004 | 2004 | 1206 |

Staff Loan additionally showed `Income from write off` mapped to code 1205 with type Assets. That extra row is retained as reference-only because the label/type combination is anomalous for AIMSCAMS accounting and must not be silently mapped into the local chart.

### Safe implementation boundary

- Draft import is restricted to the current development environment and `aimscams_enterprise_dev`; it never changes an Approved/Active policy.
- Credit policy Drafts combine verified reference fields with saved local loan-product terms where an exact local product exists. Unknown dropdown options, Approval roles, unconfigured ledger mappings and institution-specific provisioning/holiday choices remain unset.
- Reference ledger codes are resolved against active institution ledgers and account group types. Reference role names are resolved against roles granted within the same institution. Remote database IDs are never copied.
- Drafts require review before approval. A policy's Draft JSON `active` flag remains unset unless local evidence establishes it.

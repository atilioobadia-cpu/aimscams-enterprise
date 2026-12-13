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

Loan Stages: Captured tabs are Application, KYC & Documentation, Guarantor & Collateral, Eligibility & Credit Verification, Fee & Payments, Sanctions & Approval, Disbursement. Application capture shows CppRequiredApproval, Default Role (required), Default Assignee, Description. Other stage-specific field contents/options are not captured.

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
- Approved/Active credit policies now require the six captured accounting rows and seven captured stage names, reject duplicate/unknown rows, require the observed Application default role and validate stage role/user references against configured records. Each accounting code must resolve to exactly one active ledger in the current institution. The UI lookup values for users, roles, charges and ledgers come from the application APIs. No uncaptured enum values were invented; fields without a verified option domain remain text inputs.
- Focused WSL verification: backend build succeeded; policy validator plus persistence endpoint tests passed **32/32**; frontend TypeScript typecheck passed. The persistence tests exercise create/list/update round-trip and reject cross-institution product and COA references. The full backend suite and live-browser review were not run in this pass.
- Migration `20261213150000_AddMembershipPolicyConfiguration` is present but has not been applied to the live/dev database. Deploying this schema change requires applying the migration in the intended environment.
- The visible field/section inventory is implemented, but reference material still does not establish all conditional Credit Product Policy subfields, complete dropdown domains, detailed contents of every stage tab, or the institution-approved accounting treatment for each policy mapping. Those values remain unset/unconstrained where evidence is absent rather than guessed.
- Mainland Tanzania is the approved jurisdiction and Tier 3 SACCOS is the recorded design target. The institution's actual legal form, licence, tier and supervisory assignment are not evidenced in the repository. Regulatory applicability remains fail-closed; no tier-specific behavior or compliance claim is enabled by this implementation.

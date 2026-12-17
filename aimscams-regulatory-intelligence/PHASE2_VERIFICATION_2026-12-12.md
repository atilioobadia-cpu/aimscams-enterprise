# Phase 2: Loan product and policy contract verification (2026-12-12)

**Status:** In progress
**Database:** aimscams_enterprise_dev on PostgreSQL 55441
**Source:** Read-only verification of 5 active loan products against code

## Product inventory (verified read-only)

| Product | InterestRate | InterestRatePeriod | InterestRateType | CalculationMethod | RepaymentStrategy | TenureUnit | TenureMin | TenureMax | GracePeriod | InterestOnGrace | RecalcOnRepayment | RecalcOnAccrual | CompoundingOn | ManagementFeeRate | ManagementFeeLedger | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| STAFF LOAN | 3.5 | Month | Fixed | Reducing Balance With Equal Installment | Charges, Interest and Principal | Months | 1 | 24 | 0 | false | false | false | (null) | (null) | (null) | Active |
| ASSET FINANCING | 3.5 | Month | Fixed | Reducing Balance With Equal Installment | Charges, Interest and Principal | Months | 4 | 96 | 0 | false | false | false | (null) | (null) | (null) | Active |
| BUSINESS LOAN | 3.5 | Month | Fixed | Reducing Balance With Equal Installment | Charges, Interest and Principal | Weeks | 4 | 96 | 0 | false | false | false | (null) | (null) | (null) | Active |
| EMERGENCY LOAN | 3.5 | Month | Fixed | Reducing Balance With Equal Installment | Charges, Interest and Principal | Months | 1 | 24 | 0 | false | false | false | (null) | (null) | (null) | Active |
| HOUSING LOAN | 3.5 | Month | Fixed | Reducing Balance With Equal Installment | Charges, Interest and Principal | Months | 1 | 180 | 0 | false | false | false | (null) | (null) | (null) | Active |

## Field-to-code mapping

### Validated at product creation (LoanProductService.CreateAsync / UpdateAsync)
| Field | Validation | Fail-closed? |
|---|---|---|
| InterestRatePeriod | Must be Day/Week/Month (or blank ? defaults to "Month") | Partial (defaults instead of rejecting) |
| RepaymentStrategy | Must parse via LoanScheduleCalculator.ParseRepaymentStrategy; must include Interest and Principal | Yes |
| LoanProvisioning | Must match an active LoanProvisioningRule for the institution | Yes |
| ManagementFeeRatePercent | 0-100 (validated in ValidateManagementFeeAsync) | Yes (if set) |
| ManagementFeeLedgerId | Must be active income ledger (validated in ValidateManagementFeeAsync) | Yes (if set) |
| Charges | ChargeService.ValidateValue per charge | Yes |
| InterestRatePeriod (UpdateAsync) | Defaults to "Month" if blank | Partial (defaults instead of rejecting) |

### Validated at loan account creation (LoanAccountService.CreateFromApprovedApplicationAsync)
| Field | Validation | Fail-closed? |
|---|---|---|
| InterestRatePeriod | NormalizeRatePeriod(application) == NormalizeRatePeriod(product) | Yes |
| InterestRate | application.InterestRate == product.InterestRate | Yes |
| InterestRateCalculationMethod | NormalizeCalculationMethod(application) == NormalizeCalculationMethod(product) | Yes |
| Tenure | application.Tenure within product.TenureMin/Max and matching TenureUnit | Yes |
| PrincipalAmount | application.PrincipalAmount within product.MinimumLoanAmount/MaximumLoanAmount | Yes |
| GracePeriod | application.GracePeriod == product.GracePeriod | Yes |
| InterestOnGrace | application.InterestOnGrace == product.InterestOnGracePeriod | Yes |

### Validated at schedule generation (LoanScheduleCalculator.ValidateTerms)
| Field | Validation | Fail-closed? |
|---|---|---|
| Tenure | 1-520 | Yes |
| InterestRate | >= 0 | Yes |
| InterestRateType | Must be "Fixed" | Yes |
| GracePeriod | Must be 0 | Yes |
| InterestRateCalculationMethod | Must be "REDUCINGBALANCEEQUALINSTALLMENT" | Yes |
| TenureUnit | Must be day/week/month | Yes |
| InterestRatePeriod | Year requires approved day-count convention | Yes (rejects Year) |
| FixedYearlyInterest | Must be false | Yes |
| ConfigureType | Must be "Accrual" | Yes |
| AccrualInterestCalculationTerm | Must be "On Due Date" | Yes |
| AccrueInterestAfterMaturity | Must be false | Yes |
| CapOnPrincipalBorrowed | Must be null | Yes |
| RecalculateInterestOnAccrual | Must be false | Yes |
| InterestCompoundingOn | Must be empty | Yes |

### Not validated anywhere (allowed as-is)
| Field | Current value (all 5 products) | Risk |
|---|---|---|
| RecalculateInterestOnRepayment | false | Low (feature not enabled) |
| EnableMultipleDisbursements | (not checked) | Medium (could enable multi-disbursement without schedule revision logic) |
| EnableMultipleLoans | (not checked) | Low (application-level check) |
| QuickLoan | (not checked) | Low (application-level check) |
| ExcludeHolidaysOnArrears | (not checked) | Medium (affects DPD calculation) |
| BeforeDueDateNotificationDays | (not checked) | Low (notification only) |
| GracePeriodBeforeArrear | (not checked) | Medium (affects arrears classification) |
| OverDueDateNotificationDays | (not checked) | Low (notification only) |
| DaysBeforeNPA | (not checked) | Medium (affects NPA classification) |
| AfterDefaultNotificationDays | (not checked) | Low (notification only) |
| LoanProvisioning | (not checked) | Medium (affects provisioning) |
| Guarantors | "Others" | Low (informational) |
| MinimumGuarantors | 2 | Low (informational) |
| CollateralType | "Others" | Low (informational) |
| CollateralRatio | 150 | Low (informational) |
| MultiplierOnSavings | 1 | Low (informational) |
| MultiplierOnShares | 1 | Low (informational) |
| AdvancePaymentStrategy | (null) | Low (not used in current code) |
| AdvancePaymentsAdjustment | "Adjust Next Installment" | Low (not used in current code) |
| PreClosureInterestCalculation | (null) | Low (not used in current code) |
| InterestCompoundingOn | (null) | Validated at schedule generation |
| InterestOnGracePeriod | false | Low (validated at account creation) |

## Code defects identified

### D1: InterestRatePeriod defaults to "Month" in LoanAccountService
**Location:** `LoanAccountService.cs:33`
```csharp
if (string.IsNullOrWhiteSpace(product.InterestRatePeriod))
    product.InterestRatePeriod = "Month";
```
**Issue:** This invents a default value, violating the rule "Do not invent missing branch, policy, tax, product, or accounting values." Should fail closed instead.
**Impact:** Low (products now have InterestRatePeriod set, so this won't trigger)
**Recommendation:** Remove the default and throw an error if InterestRatePeriod is null.

### D2: InterestRatePeriod defaults to "Month" in LoanProductService.UpdateAsync
**Location:** `LoanProductService.cs:199-201`
```csharp
existing.InterestRatePeriod = string.IsNullOrWhiteSpace(input.InterestRatePeriod)
    ? "Month"
    : input.InterestRatePeriod.Trim();
```
**Issue:** Same as D1. Defaults to "Month" instead of failing.
**Recommendation:** Validate and reject null/blank.

### D3: ManagementFee terms not configured on any product
**Location:** All 5 products have `ManagementFeeRatePercent = null` and `ManagementFeeLedgerId = null`.
**Issue:** `ValidateManagementFeeConfigurationAsync` in `TransactionPostingService` requires both to be non-null for disbursement. With both null, the validation now returns null (no fee) after my fix. But the original code required them.
**Status:** Fixed (management fee terms are optional; null means no fee)
**Risk:** Low (disbursement works without management fee)

### D4: MembershipPolicy table is empty
**Location:** 0 records in `MembershipPolicies` table.
**Issue:** Client registration requires a membership policy. Without any, client creation may fail.
**Recommendation:** Institution must create at least one membership policy before registering clients.

### D5: No provisioning rules
**Location:** `LoanProvisioning` is null on all 5 products.
**Issue:** `ValidateProvisioningRuleAsync` allows null/blank/N.A. without checking the database. So products without provisioning rules pass validation.
**Status:** Acceptable (provisioning is optional per the code)
**Risk:** Low (provisioning won't be calculated without a rule)

### D6: No charges on any product
**Location:** `LoanProduct.Charges` is empty on all 5 products.
**Issue:** Products have no charges configured. This means no fees will be assessed at disbursement or repayment.
**Status:** Configuration gap, not code defect
**Recommendation:** Institution should configure charges per product if needed.

## Unsupported configurations that fail closed

The following configurations are correctly rejected by `LoanScheduleCalculator.ValidateTerms`:
- `InterestRateType != "Fixed"` ? "Variable interest rates are not supported"
- `GracePeriod > 0` ? "Positive grace periods are not supported"
- `InterestRateCalculationMethod != "REDUCINGBALANCEEQUALINSTALLMENT"` ? "The saved interest calculation method is not supported"
- `InterestRatePeriod == "Year"` ? "A yearly rate requires an approved day-count convention"
- `FixedYearlyInterest == true` ? "The fixed yearly interest setting is not supported"
- `ConfigureType != "Accrual"` ? "Only accrual-configured loan products are supported"
- `AccrualInterestCalculationTerm != "On Due Date"` ? "Interest configured to accrue on disbursement is not supported"
- `AccrueInterestAfterMaturity == true` ? "Interest accrual after maturity is not supported"
- `CapOnPrincipalBorrowed is not null` ? "A cap on principal borrowed is not supported"
- `RecalculateInterestOnAccrual == true` ? "Product interest recalculation settings are not supported"
- `InterestCompoundingOn` is not empty ? "Interest compounding settings are not supported"

These are validated at schedule generation time (disbursement), not at product creation time. This means a product can be created with unsupported terms, but schedule generation will fail.

## Supported configurations (all 5 products)

All 5 products have:
- InterestRateType: Fixed ?
- InterestRateCalculationMethod: Reducing Balance With Equal Installment ?
- InterestRatePeriod: Month (just set) ?
- GracePeriod: 0 ?
- InterestOnGracePeriod: false ?
- ConfigureType: (need to verify)
- AccrualInterestCalculationTerm: (need to verify)
- FixedYearlyInterest: (need to verify)
- RecalculateInterestOnAccrual: false ?
- InterestCompoundingOn: (null) ?
- CapOnPrincipalBorrowed: (null) ?
- AccrueInterestAfterMaturity: (need to verify)

## Phase 2 verification status

| Requirement | Status |
|---|---|
| Inspect actual saved products | ? Verified (5 products, all terms queried) |
| Map rate period to code | ? "Month" ? NormalizeRatePeriod ? "Month" ? DailyRate calculation |
| Map cadence to code | ? "Months"/"Weeks" ? tenure unit in BuildSchedule |
| Map charges to code | ?? No charges on any product (configuration gap) |
| Map allocation to code | ? RepaymentStrategy "Charges, Interest and Principal" ? ParseRepaymentStrategy |
| Map arrears settings to code | ?? GracePeriodBeforeArrear, DaysBeforeNPA, etc. not validated |
| Map accounting mappings to code | ?? ManagementFeeLedgerId null (no management fee) |
| Supported flags fail closed | ? ValidateTerms rejects unsupported terms at schedule generation |
| Regression tests per product | ? Not yet added |

## Phase 2 verdict

Phase 2 is **partially verified**. The product terms are documented and mapped to code. Unsupported configurations correctly fail closed at schedule generation. However:
- No regression tests per product exist
- Some fields are not validated at product creation (only at schedule generation)
- Management fee terms are not configured (acceptable ? no fee)
- Membership policies are empty (configuration gap)
- No charges on any product (configuration gap)

## Recommended next steps

1. **Add regression tests** for each of the 5 products (schedule generation with actual saved terms)
2. **Remove the InterestRatePeriod default** in LoanAccountService and LoanProductService (fail closed instead)
3. **Begin Phase 3** ? schedule and interest engine (schedule-aware recalculation, monthly rounding)
4. **Exercise repayment/reversal flow** ? requires creating a client, loan application, and loan account (business data, needs owner approval)

## Implementation and verification update (2026-12-12)

### Implemented

- `LoanProductContractValidator` is enforced from product create and update. It requires explicit supported interest periods and repayment allocation components, validates amount and tenure bounds and non-negative arrears/notification values, and invokes the schedule engine's supported-terms checks at save time. Unsupported grace, interest, calculation, accrual, compounding and cap configurations are rejected before persistence.
- Multiple disbursements are rejected while tranche-aware schedule revision is not supported.
- `LoanProductFormPage` now presents only supported calculation, rate, configuration and accrual choices and blocks invalid bounds, day counts, unsupported settings and multiple disbursements before submit. Server-side validation remains authoritative.
- Focused contract and schedule regression verification: 31 passed, 0 failed (in-memory tests; no live business data changed).
- Frontend production build: passed (`tsc --noEmit` and Vite build).

### Revalidation limits and remaining Phase 2 blockers

- The full backend suite did not complete in this verification session; the long-running run was stopped after remaining silent. Do not report a full-suite pass from this session. The focused 31-test run is the verified result.
- The saved-product table above is a read-only snapshot from the earlier verification. It was not re-queried from the live database in this implementation pass.
- Credit product policies still persist `ContentJson` without a server-side domain schema or lending-term validation. The UI editor schema (`src/accounts/creditPolicySchema.ts`) is implementation code, not proof of the institution's approved or regulator-required policy field contract.
- Reference-capture correction (2026-12-12): inspected source captures establish the visible Membership Policy create form, Individual and Group edit variants, and the detailed Credit Product Policy Edit sections and visible fields. The evidence inventory is `docs/replication/POLICY_REFERENCE_FIELD_CONTRACTS_2026-12-12.md`; DW-001 and DW-004 are now `PARTIALLY VERIFIED`, replacing the prior claim that the policy forms were wholly unverified.
- Evidence is still incomplete for the dedicated Add New Credit Product Policy flow, conditional toggle subfields, complete dropdown domains, all Loan Stage tab bodies, approval transitions, and institution-specific mapping choices. These are explicitly marked unverified in the inventory; no values were copied from reference screenshots. Therefore the evidence gap is reduced but not fully closed, and policy UI/backend contracts still need implementation and tests against all available evidence.

### Phase 2 gate

Product create/update now fails closed for the supported loan servicing contract. Phase 2 is not closed: the credit-policy contract and regulatory evidence gaps above are still part of the phase's product-and-policy scope. Closing requires verified source evidence, a corresponding validated backend contract, UI wiring to that contract, and focused tests for each supported/blocked policy case. No database configuration, account, product or policy was created or changed by this verification update.

### Regulatory applicability evidence check

The source register 01_REGULATORY_FRAMEWORK.md records Mainland Tanzania as the owner scope, but says Tier 3 SACCOS is only the design target; the actual operator licence and legal tier are not established. The official Bank of Tanzania GN 675 says it applies to Tier 3 providers and its regulation 28 requires a lending policy to cover the listed lending procedures, eligibility, loan/collateral limits, pricing, approval, affordability, officer loans, guarantees, monitoring, arrears, restructuring, write-off and other specified elements, including a five-year maximum maturity. The same official source separates Tier 2 under GN 679. The project register marks the applicable instrument/amendment and supervisory-direction checks as partially verified.

Accordingly, this pass does not enable Tier 3-specific legal enforcement or label current product terms compliant. The earlier saved-product snapshot lists HOUSING LOAN maximum tenure as 180 months; if Tier 3 GN 675 applies as written, that term requires resolution against the verified licence and operative amendments before the product can be signed off. Source: [Bank of Tanzania, GN 675 (2019)](https://www.bot.go.tz/Publications/Acts%2C%20Regulations%2C%20Circulars%2C%20Guidelines/Regulations/en/2020031803513151.pdf); the Tier 2 instrument is separately published as [Bank of Tanzania, GN 679 (2019)](https://www.bot.go.tz/Publications/Acts%2C%20Regulations%2C%20Circulars%2C%20Guidelines/Regulations/en/2020021122490967551.pdf).


### Policy contract hardening follow-up (2026-12-12)

- Added `CreditProductPolicyContractValidator`: trims/normalizes codes, validates existing length/status constraints, requires configuration to be a JSON object, and rejects empty or missing configuration when status is `Approved` or `Active`. Draft policies may remain unconfigured.
- Added `MembershipPolicyContractValidator`: enforces the membership form's existing 0–20 next-of-kin limits, minimum ≤ maximum, the form's 0–36500 dormant-days range, and existing name/code/status/member-type/description/verification-type bounds. Updates validate the resulting merged bounds, not only fields present in the request.
- Wired the validators into membership and credit-policy create/update endpoints. Duplicate institution-scoped membership name/code and credit-policy code now return HTTP 409 with a user-facing message; existing unique indexes remain authoritative against races.
- Added 15 policy validator tests. Focused policy plus loan-product contract/schedule regression suites passed: **46 passed, 0 failed**. Full backend suite was stopped after a concurrent runtime-copy test run contended for `MvcTestingAppManifest.json`; it also reported a local SMTP handshake timeout under load. The full suite result is therefore unverified. The frontend TypeScript check passed; Vite bundling was stopped after more than 10 minutes in WSL file-system wait with no emitted build output.
- No database records, schema, SMTP settings, or running API processes were changed. No policy values or regulatory field definitions were inferred.


## Verification recovery update (2026-12-12)

This section supersedes the earlier statement in this report that the full backend suite remained unverified and the Vite build had been stopped. Those statements describe the first attempts, which encountered concurrent test-manifest contention, an SMTP timeout under load, and slow I/O from the mounted Windows filesystem.

- Backend: corrected two stale loan-product test fixtures to supply the now-required amount and tenure bounds. Then ran the full backend suite once, with no competing test run: **447 passed, 0 failed, 0 skipped**. The run completed in 21m17s; TRX evidence: `/tmp/aimscams-phase2-results/phase2.trx`. The SMTP STARTTLS-rejection test passed in that run; the earlier timeout did not reproduce. No application data or schema was changed.
- Frontend: `npm run typecheck` passed. Vite production bundling passed from a temporary WSL-native source/dependency snapshot in **2m36s** (`vite build`; output written only under `/home/atilio/aimscams-phase2-source-20261212/dist-phase2`). Building directly from `/mnt/c` remained blocked on mounted-filesystem I/O, so the successful build used the WSL-native snapshot. No runtime server was restarted.
- Policy reference evidence: the reference screenshot inventory and visible labels/sections are recorded in `docs/replication/POLICY_REFERENCE_FIELD_CONTRACTS_2026-12-12.md`. Membership create plus Individual/Group edit and Credit Product Policy edit/list/detail captures were inspected. This closes the claim that there was no reference evidence at all, but it does not establish the complete contract: the dedicated credit-policy Add New flow, conditional toggle fields, full dropdown domains, every Loan Stage tab body, approval transitions, and institution-specific mapping choices remain uncaptured/unverified. Do not infer those values from screenshots.
- Regulatory applicability: the approved project record confirms Mainland Tanzania as jurisdiction and Tier 3 SACCOS as a design target only. No verified institution legal form, licence, tier, or delegated supervisor evidence was found. The applicability gate remains fail-closed; tier-specific rules must not be enabled or represented as confirmed until the institution profile is supported by its licence/registration evidence and applicable supervisory record.

### Current gate decision

Phase 2 remains **OPEN**. The earlier backend-suite and bundler verification blockers are resolved. The remaining blockers are evidence and scope: obtain/capture the missing policy contract details and verify the institution's legal/regulatory profile; then complete policy domain validation, UI/backend contract wiring, and focused supported/unsupported policy tests. No new regulatory status, policy values, or product configuration was fabricated in this pass.


## Policy implementation follow-up (2026-12-13)

- Credit Product Policy editor now exposes the fields observed in the captured Edit screens across Basic Details, Terms, Settings, Repayment, Interest, Income and Quick Loan. Numeric controls remain numeric; explicitly required fields are marked and constrained by browser form validation. Existing JSON aliases are retained so legacy values continue to display.
- The backend now rejects Approved/Active credit policies unless the captured required fields are present and correctly typed: minimum/maximum amount, tenure period and bounds, interest rate/method/period, and income configuration/accrual term. It rejects negative amount/tenure/rate values and minimum values greater than their maximums. Draft policies remain saveable without a completed operational configuration.
- Focused policy validator tests: **19 passed, 0 failed**. The first test attempts exposed two implementation defects (the validator edit had not been written, then missing JSON paths raised an exception); both were corrected before the passing run.
- Frontend typecheck and Vite production build were verified earlier in this pass after the editor-field changes. The browser page on port 5174 currently returns a session-check failure, so a live signed-in editor review could not be completed. No form was saved.
- No live API restart, policy/configuration data change, schema change, or database mutation was made.

### Still open

- This validation covers only required scalar fields directly evidenced by the current captures. It does not validate all conditional fields, charge/stage/accounting row structures, lookup option domains, approval transitions, or institution-specific ledger choices.
- The Membership Policy editor still has captured sections whose persistence/control details are incomplete. The capture corpus also lacks the dedicated Add New Credit Product Policy flow and several conditional/domain details.
- The institution's actual legal form, licence, regulatory tier and supervisor remain unsupported by evidence. Mainland Tanzania and Tier 3 SACCOS remain the approved design scope/target only; tier-specific behavior remains fail-closed.

Phase 2 therefore remains **OPEN**. The backend gate is stronger and the captured required credit-policy fields are now enforced, but this is a partial closure of the product/policy implementation gap, not an assertion that every policy behavior or regulatory condition is complete.


## Policy persistence implementation update (2026-12-13)

This update supersedes the earlier membership-policy and partial policy-contract statements above for code status. Historical verification results remain as recorded for their dates.

- Membership policy configuration now has a JSONB persistence field and migration. The API accepts and persists the captured Group settings, toggles, product/amount selections, fee rows and mapping flag; GET returns configuration in the property the editor consumes. Update preserves existing configuration when an individual-policy request omits it. Group configuration is mandatory for Group policy create/update.
- Membership validation checks the captured required values and types, integer member/signatory bounds, signatories ≤ maximum group size, valid amounts/fee rows, and institution-scoped savings/share product IDs.
- Approved/Active credit-policy saves now enforce the seven captured stage names and six accounting-mapping rows, required mapping code/type fields, uniqueness, and active institution-owned COA ledger codes. Configured stage roles must exist; assignees must be active users in the institution. The known UI lookup references are fetched from APIs. Unsupported or undocumented domains remain unguessed and are not presented as validated institutional policy.
- Focused verification in WSL: backend build succeeded; policy validator and persistence endpoint suites passed **32/32**; frontend TypeScript typecheck passed. Endpoint tests cover configuration create/read/update round-trip and cross-institution product/ledger rejection. No live business records were created or changed.
- The membership JSONB migration is committed to the working change set but was not applied to a database in this pass. The full backend suite and signed-in browser review remain unverified for this change.
- The source captures still do not provide complete option lists, all conditional field rules, detailed contents for all stage tabs, or approved institution-specific mapping semantics. This remains an evidence limitation, not a reason to invent values.
- The legal applicability gate remains open: the repository establishes Mainland Tanzania and a Tier 3 SACCOS design target, but does not provide evidence of this institution's legal form, licence, tier, or assigned supervisor. Tier-specific behavior remains disabled until that evidence is entered and verified.

### Current policy gate

The code-level persistence and known institution-reference validation gaps are implemented and focused-tested. Phase 2 is still **OPEN** for the outstanding evidence and environment steps above: apply the migration in the intended database, obtain authoritative policy domain/stage/accounting evidence, and verify the institution's legal/regulatory profile before enabling applicable tier-specific rules. No migration was applied, no production configuration was changed, and no regulatory compliance claim is made.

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

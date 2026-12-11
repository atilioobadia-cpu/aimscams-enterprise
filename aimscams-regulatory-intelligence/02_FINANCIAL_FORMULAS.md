# Financial formulas

Status: research in progress. This file records formula findings and current AIMSCams implementation behavior. It is not a complete formula specification, and no unverified rule is presented as an implementation requirement.

Last updated: 2026-12-04

## Scope

This file covers interest, repayment schedules, fees, penalties, arrears, provisioning, and rounding. It compares verified regulatory sources and current AIMSCams implementation behavior. It does not invent rates, methods, thresholds, or accounting treatment.

## Owner-approved product policy direction

The owner approved saved product settings as the source of truth for each product's interest basis, schedule, charges and repayment allocation, and approved product terms for arrears, provisions, settlement, restructuring, write-off and recovery. The existing COA is authoritative; transaction users select approved active ledgers per transaction. A required parameter must be explicitly configured on the product or prescribed by applicable law. Do not fill missing values with a guessed global default. If a configured component cannot be processed correctly by the current servicing/posting code, reject before posting and identify the unsupported component.

The owner confirmed a loan calculation convention across schedules: accrue on the disbursement date and repayment/installment date; a principal payment affects the balance starting the following date. Aggregate exact interest by calendar month and round each month's total once to a minor unit, with midpoint ties away from zero. This sets date and rounding behavior; it does not decide the general-ledger accrual event or account. The previously discussed four-week weekly loan remains a synthetic test fixture only, not a global product cadence. See [owner decisions](owner-decisions.md).

## Current AIMSCams implementation behavior

### Weekly schedule implementation

Current code: `backend/Access/LoanScheduleCalculator.cs`, `BuildSchedule`.

Observed behavior:

- Schedule cadence is read from the saved loan account tenure unit: Days, Weeks, or Months.
- Tenure must be from 1 to 520 schedule periods.
- Principal must be positive.
- Interest rate type and rate period are stored separately. New accounts copy both values from the saved loan product; the rate period must be configured before account creation.
- The engine accumulates daily rates across each schedule period. Day, Week, and Month are accepted rate periods. Yearly rates are blocked until an approved day-count convention is configured.
- Variable rates, positive grace periods, the fixed-yearly-interest flag, and methods other than reducing-balance equal installments are rejected by this schedule engine.
- The equal installment is calculated using the accumulated period rates.
- Interest for each installment is calculated on the remaining principal and the accumulated period rate.
- The final installment takes the remaining principal.
- The accrual interval includes the disbursement date and each due date; principal due on a date reduces the accrual balance starting the next date.
- Exact daily interest is grouped by calendar month. Cumulative monthly interest is rounded once to whole minor units using `MidpointRounding.AwayFromZero`, and installment rows receive the rounded monthly differences so their total matches the monthly rounded amount.
- The equal installment and principal amounts are represented in whole minor units; the final installment takes the remaining principal.
- The system uses integer minor units for money.
- Automated tests cover Day/Week/Month cadence, principal conservation, the owner-confirmed disbursement/due-date convention and monthly rounding, a synthetic four-week schedule, and unsupported saved terms.
- Loan Details reads persisted installment rows through a branch-scoped schedule endpoint and displays due, paid and remaining principal/interest. The isolated synthetic transaction test confirms schedule visibility, payment posting, and branch-scope hiding.
- Validation in the current checkout: 217 backend tests passed in an isolated temporary copy; frontend lint and production build passed. This did not apply the new migration to the running database or verify runtime behavior.

This implementation supports equal-installment reducing-balance schedules for saved Day, Week, and Month cadence using explicit product rate periods. For monthly rates the calculator prorates by the actual calendar-month length; weekly rates are divided across seven days. Yearly rates are blocked pending an approved day-count convention. Other calculation methods, variable rates, positive grace periods, and fixed-yearly-interest configuration are not yet supported by this schedule path. BOT GN 298 of 2025 requirements are conditional on provider scope; the operator's actual tier/licence and rule currentness remain unresolved.

The persisted schedule is a projected installment plan. There is no separate monthly accrued-interest entity, accrual posting job, or accrual journal event in this path. The confirmed date and monthly-rounding convention changes schedule calculation only; it must not be described as actual monthly accounting accrual until the accrual posting contract and COA treatment are implemented and verified.

### Repayment allocation implementation

Current code: `backend/Access/LoanScheduleCalculator.cs`, `AllocateRepayment`.

Observed behavior:

- Amount must be positive.
- Only installments with `DueDate <= valueDate` are considered.
- Installments are ordered by due date and sequence.
- The saved repayment strategy is parsed in configured order, including comma-separated and `and`-joined components.
- For each installment, components are applied in the order specified by the strategy.
- Interest is applied up to the outstanding interest for that installment.
- Principal is applied up to the outstanding principal for that installment.
- The method throws if the repayment exceeds the amount currently due.
- Principal and interest are allocated. Charges currently return 0 only when there is no configured charge amount; posting rejects non-zero configured charges until supported mappings exist. Penalties are not supported.

This is an implementation behavior, not a universal regulatory allocation rule. Owner direction is to use the allocation strategy saved on the selected product (the discussed product displays Charges, Interest and Principal). Parser and posting tests cover this setting and ensure unsupported components are rejected rather than partially posted. Excess-payment, charge, penalty, and legal allocation behavior remain gated pending supported product data and accounting treatment.

## Interest calculation methods

### Reducing-balance equal installment

Formula:

`PMT = P * r / (1 - (1 + r)^-n)`

Where:

- `P` = principal.
- `r` = periodic interest rate.
- `n` = number of periods.
- `PMT` = periodic payment.

Reducing-balance interest is required by BOT Financial Consumer Protection Regulations reg.13(4), inserted by GN 298 of 2025, for providers within that instrument's scope. This equal-installment formula is one possible schedule method; the periodic rate and day-count convention must be defined by approved policy and applicable contract terms. The law's balance-basis requirement does not alone select this PMT formula.

### Flat-rate interest

Formula:

`Total interest = P * annual rate * term in years`

`Installment = (P + total interest) / n`

Where:

- `P` = principal.
- `n` = number of installments.

Flat-rate interest is a reference method. Its use, disclosure, and legal treatment must be verified against Tanzanian law and the institution's approved product policy.

### Daily interest accrual

Formula:

`Interest = principal * annual rate * days / day-count divisor`

Where:

- `days` = number of days in the accrual period.
- `day-count divisor` = 365, 360, or another convention defined by policy or contract.

The divisor must not be assumed. It must be specified by approved policy and verified against the applicable legal and accounting requirements.

### Effective annual rate

Formula:

`EAR = (1 + nominal rate / m)^m - 1`

Where:

- `nominal rate` = stated annual rate.
- `m` = number of compounding periods per year.

This formula is a reference calculation. Its use for disclosure or comparison must be verified against Tanzanian requirements.

## Schedule generation methods

### Equal principal repayment

Formula:

`Principal per period = P / n`

`Interest per period = outstanding principal * periodic rate`

Where:

- `P` = principal.
- `n` = number of periods.

### Bullet repayment

Formula:

`Interest per period = P * periodic rate`

`Principal due at maturity = P`

### Grace periods

During a principal grace period, principal is not due. Interest may be due or capitalized depending on the approved product policy. The treatment must be documented in the loan agreement and product policy.

### Partial disbursement

When a loan is disbursed in tranches, interest and principal due dates must be recalculated from the disbursement dates and approved product policy. The calculation must preserve the original schedule version and audit trail.

### Early repayment

GN 675 regulation 37 says a member may repay all or part of a loan on any business day without penalty; when the loan is fully prepaid before maturity, no interest is due for the remaining maturity period. This is verified in the original Tier 3 text, with amendment/currentness review still bounded. Product calculations must still define the payoff date, accrued interest to that date, lawful fees, allocation, and rounding; do not charge future-term interest on a full early settlement under the original rule.

## Fees and charges

The following fee categories may be relevant:

- Application fees.
- Processing fees.
- Management fees.
- Insurance fees.
- Legal fees.
- Valuation fees.
- Service charges.
- Other permitted charges.

For each fee, the following must be established before implementation:

- Whether the fee is permitted.
- When it may be charged.
- Whether it is deducted upfront or collected separately.
- Whether it is refundable.
- How it is disclosed to the borrower.
- How it affects the cost of credit.
- Accounting treatment.
- Tax treatment, where authoritative evidence exists.

Distinguish institution policy from regulatory restriction. Do not implement a fee rule without source-backed evidence or approved policy.

## Penalties

Penalties may be based on:

- Outstanding principal.
- Overdue principal.
- Overdue installment.
- Unpaid interest.
- Fixed amounts.
- Daily or periodic amounts.

The penalty base, rate, frequency, waiver rules, and reversal treatment must be established from approved policy and verified legal requirements. Do not select one penalty formula without evidence.

## Arrears and delinquency

The following definitions must be established from verified sources:

- Days past due (DPD).
- Overdue principal.
- Overdue interest.
- Overdue fees.
- Total arrears.
- Portfolio at Risk (PAR).
- PAR 1, PAR 30, PAR 60, PAR 90.
- Non-performing loans.
- Defaulted loans.
- Restructured loans.
- Written-off loans.
- Cure and regularization.

The current AIMSCams implementation does not establish a universal definition. For Mainland Tier 3 SACCOS, GN 675 reg.39 directly defines delinquency triggers; reg.40 supplies DPD classification. These are distinct from portfolio-at-risk formulas and from rules for other tiers. The original 2019 text is verified, but its current amendment status remains open.

## Loan loss provisioning

For Mainland Tier 3 SACCOS, the original GN 675 reg.40 text sets classification and minimum provision values: especially mentioned (31-90 DPD), 10%; substandard (91-180), 30%; doubtful (181-365), 50%; loss (>365), 100%. Currentness is not yet confirmed. The inspected clause does not fully resolve provision base, collateral treatment, guarantees, journal mapping or reversal mechanics; these remain open. Do not generalize this schedule to Tier 1, Tier 2, Tier 4 or Zanzibar.

GN 675 reg.41 requires suspension of interest accrual after 90 delinquent days, reversing accrued but uncollected interest to suspense, and restoration after regularization. Exact regularization criteria and treatment under current amendments remain to be verified.

## Rounding

The owner-approved loan schedule rule is to aggregate exact interest by calendar month and round that month's total once to whole minor units using `MidpointRounding.AwayFromZero`. The schedule distributes the monthly rounded amount across installments by cumulative rounding differences. This does not establish fee, penalty, provision, or journal rounding rules; those still require the corresponding approved policy/accounting treatment.

Rounding must be documented for:

- Interest per period.
- Installment amount.
- Final installment adjustment.
- Fee calculation.
- Penalty calculation.
- Provision calculation.
- Journal entry amounts.
- Report totals.

## Worked examples

No worked examples are included yet. Worked examples will be added only after the formula, rounding, day-count, and policy rules are verified. Each example must include inputs, intermediate calculations, expected result, and source.

## Golden test requirements

Golden tests must cover:

- One-day loan.
- One-month loan.
- Twelve-month loan.
- Leap-year loan.
- February month-end.
- Disbursement on month-end.
- Disbursement on a weekend.
- Backdated disbursement.
- Early settlement.
- Partial disbursement.
- Exact installment payment.
- Underpayment.
- Overpayment.
- Zero payment.
- Payment before due date.
- Payment on due date.
- Payment one day late.
- Payment after several missed installments.
- Multiple repayments on one date.
- Duplicate transaction request.
- Rounding boundaries.
- Final installment adjustment.
- Large principal values.
- Very small principal values.
- Delinquency thresholds.
- Cure after arrears.
- Restructuring.
- Write-off.
- Recovery after write-off.
- Reversals.
- Concurrent posting.
- Branch mismatch.
- Unbalanced journal.

## Unresolved formula items

1. Reducing-balance interest is required for providers covered by BOT FCP regulation 13(4) as amended in 2025. Confirm the exact institution tier and each saved product's schedule method; law does not choose equal installments or the code's monthly-to-daily conversion.
2. Day-count and accrual dates must be read from explicit product settings or the applicable contract; the saved values are not yet inventoried.
3. Half-away-from-zero is owner-approved for the discussed four-week synthetic test case. Other products must use their explicit saved rounding setting; if no setting exists, record the missing product decision rather than silently extrapolating the test fixture.
4. Penalty base, rate, frequency and waiver behavior must be read from each product's approved settings and checked against the applicable law; the servicing implementation does not yet support all cases.
5. Mainland Tier 3 SACCOS delinquency triggers and DPD classification are stated in original GN 675 regs.39-40. Confirm the institution tier and current amendments before applying them. PAR/report formulas remain open.
6. GN 675 classification and minimum provision rates are verified against the original official 2019 PDF, not the current amendment history. Provision base/collateral treatment and implementation values remain to be verified for the applicable tier.
7. Use the saved strategy on each product for repayment allocation. The stored values and support for every configured component must be inventoried; the current allocator supports principal and interest only.
8. Excess-payment handling must be explicit in the product configuration or an approved institution rule; it is not implied by the allocation order.
9. For an applicable GN 675 Tier 3 product, preserve reg.37's no-penalty early repayment and no future-term interest on full prepayment; calculate amounts to the payoff date using saved terms and applicable rounding. Confirm currentness/tier and implement the quote path.
10. Partial disbursement remains unsupported in the current posting path. Do not infer its schedule-revision policy from the general approval; establish product settings and a safe versioned recalculation path before enabling tranches.


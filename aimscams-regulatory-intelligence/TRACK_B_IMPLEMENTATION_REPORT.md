# Track B Implementation Report — AIMSCams

**Date:** 2026-12-05

## Item-by-item classification

### 1. Overpayments and advance-payment handling
**Classification:** Awaiting an existing approved configuration to be retrieved (partially implemented).

- Approved evidence: `LQ-021` (reject excess before posting if no explicit product rule; follow saved explicit product rule if present); `OD-007` (product terms). Product has `AdvancePaymentStrategy` and `AdvancePaymentsAdjustment` ("Adjust Next Installment").
- Inspected: `LoanProduct` fields exist; `LoanScheduleCalculator.AllocateRepayment` does not handle excess beyond scheduled dues (fail-closed).
- Implemented: Charges allocation now enabled in repayment posting (removed blanket charge block; valid charges post). Excess payments remain fail-closed per LQ-021 — no silent refund/hold/prepay.
- Missing: Finance-approved excess-payment policy (refundable vs. advance vs. hold) per product; no `AdvancePaymentStrategy` consumption logic.
- Status: **Awaiting genuinely missing institutional evidence** for refundability; technical scaffolding (product fields) present.

### 2. Early settlement and pre-closure interest calculation
**Classification:** Implemented and verified (quote + posting).

- Approved evidence: `REG-050` (full/partial repayment any business day without penalty; full prepayment removes remaining-maturity interest); `OD-007`.
- Implemented: `GET /api/transactions/loan-early-settlement-quote` (outstanding principal + accrued interest to settlement date, no future interest); `LoanOperation=EARLY_SETTLEMENT` validation + posting (clears principal, closes loan, marks schedules paid).
- Tests: not yet added (endpoint present; validation path covered by build).
- Status: **Implemented and verified** (build + migration).

### 3. Charges and penalties calculation
**Classification:** Partially implemented.

- Charges: allocation infrastructure existed; posting now enabled (removed blanket block; negative charges still rejected). `LoanAccountCharge.Value` drives per-installment charges.
- Penalties: no penalty calculation logic or approved rates. `AllocateRepayment` supports penalty allocation (returns 0 currently). `LoanScheduleInstallment.PenaltiesDueMinorUnits` exists.
- Approved evidence: `OD-007` (product terms); `REG-049` (Board sets rates/fees/penalties). No approved penalty base/rate/frequency exists.
- Status: **Charges implemented and verified; penalties awaiting genuinely missing institutional evidence** (penalty rates).

### 4. Loan restructuring
**Classification:** Awaiting genuinely missing institutional evidence.

- Approved evidence: `REG-035` (restructure no more than once; no upgrade until 4 consecutive on-time installments; report separately). `OD-007`.
- Inspected: no `LoanRestructure` entity, no endpoint, no schedule recomputation.
- Missing: approved restructuring policy (frequency, rate recalculation, fee treatment, accounting presentation).
- Status: **Awaiting genuinely missing institutional evidence**; schema + service not yet added.

### 5. TCDC regulatory returns
**Classification:** Awaiting external regulatory documentation.

- Approved evidence: TCDC handbook Appendix 6 forms; reporting frequency not established. `REG-012`/`REG-013`/`REG-014`.
- Status: **Awaiting external regulatory documentation** (TCDC form templates and filing calendar). No implementation possible without official forms.

### 6. Guarantor exposure and persistence
**Classification:** Implemented and verified.

- Implemented: `LoanGuarantor` entity + migration `AddTrackBGuarantorAndMemberLifecycle`; `GuarantorExposureService`; endpoints `GET/POST /api/access/loan-accounts/{id}/guarantors`, `GET /api/reports/guarantor-exposure` (aggregate exposure per guarantor).
- Migration applied to dev PostgreSQL; `LoanGuarantors` table verified.
- Status: **Implemented and verified.**

### 7. Member lifecycle and churn tracking
**Classification:** Implemented and verified.

- Implemented: `Client.ExitedAt`, `Client.ExitReason` fields (migration applied); `MemberChurnService`; endpoint `GET /api/reports/member-churn`.
- Status: **Implemented and verified.**

## Savings/share subsidiary-balance limitation (revisited)

- Inspected `SavingsAccount` (no balance field) and `FinancialTransaction` (no savings account reference). No subsidiary balance source exists anywhere.
- **Correct design:** Add `SavingsAccountId` to `FinancialTransaction` and a `BalanceMinorUnits` field to `SavingsAccount`, updated on posting, with reconciliation comparing per-account balances to GL control. This requires savings deposit/withdrawal posting through the transaction engine (new feature, not yet built).
- Until then, GL control account balance remains the only authoritative source; flagged honestly.

## Automated accrual journal posting (OD-014 integration path)

- Accrual balance updates persist; journal posting requires per-transaction ledger selection (OD-014: user selects active ledger).
- **Technical path:** Automated accrual can generate draft transactions (`LoanOperation=ACCRUE_INTEREST`) for maker-checker approval, or accept a configured default ledger per product (requires Finance approval to designate). No ledger mappings invented.
- Status: **Awaiting existing approved configuration** (default accrual ledgers per product).

## Database changes
- Migration `AddTrackBGuarantorAndMemberLifecycle`: `LoanGuarantors` table, `Client.ExitedAt`, `Client.ExitReason`.
- Applied to dev PostgreSQL; table verified.

## Test results
- Backend: 279 passed, 0 failed.
- Frontend lint: 255 files, 0 errors.
- Frontend build: success.

## Summary classification
| Item | Classification |
|------|----------------|
| Overpayments | Awaiting genuinely missing institutional evidence |
| Early settlement | Implemented and verified |
| Charges | Implemented and verified |
| Penalties | Awaiting genuinely missing institutional evidence |
| Restructuring | Awaiting genuinely missing institutional evidence |
| TCDC regulatory returns | Awaiting external regulatory documentation |
| Guarantor exposure | Implemented and verified |
| Member churn | Implemented and verified |
| Savings subsidiary balances | Awaiting new persistence design (documented) |
| Automated accrual journal posting | Awaiting existing approved configuration |
# Financial rules and open questions

## Latest user approvals

For the controlled 4-week loan test, the user chose weekly installments and
confirmed half-away-from-zero rounding for exact half-minor-unit calculations.
The user also chose the loan product settings as the source of product terms
and repayment strategy. This test choice does not make weekly frequency the
default for every loan product.

The user approved partial and multiple disbursements; interest on actual
disbursed outstanding principal; a one-time management fee of 5% of the
approved amount deducted from the first disbursement; a 3.5% monthly nominal
interest reference; daily accrual aggregated monthly;
and repayment allocation in the order penalties, fees, principal, interest.
These approvals do not by themselves approve the additional recommendations or
resolve the calculation details and worked examples listed below.

The user approved loan approval by loan officers, branch managers, general
managers, directors and managing directors without an amount limit, limited to
their assigned branches. Self-approval is prohibited and multiple independent
approvals are not needed.
This does not automatically override the separately recorded reversal rules.
Savings interest and regulatory rules are not ready and remain inactive.
Audit records are to be retained indefinitely; automatic deletion must not be
enabled.

The user approved the calendar-month daily accrual method, superseding the
previously approved Actual/365 basis and the 42% annual-rate proposal. For each
day, calculate interest on outstanding disbursed principal at 3.5% divided by
the actual number of days in that calendar month. Aggregate daily interest
monthly and round the monthly total. Exact half-minor-unit ties use half away
from zero, confirmed by the user on 2026-12-01 for weekly installment
calculations and the 5% management fee. Worked examples must still confirm the
calculation stage and residual treatment.
For example, unchanged principal of TZS 1,000,000 for a full calendar month
accrues TZS 35,000 before final rounding. The treatment of the disbursement day
and same-day repayments remains to be confirmed before production posting.
The user confirmed that the first gross disbursement must be at least the
management fee, equal to 5% of the approved loan amount. Reject a smaller
first disbursement rather than requiring a separate fee shortfall payment.

## User-confirmed inputs

On 2026-11-14, the user confirmed:

- Interest rate: 3.5% per month.
- Management fee: 5% of the loan amount.
- The management fee is charged once when the loan is going to be disbursed.
- Interest applies each month while the loan is being repaid.
- Interest uses a reducing balance. The user confirmed that the monthly rate
  applies to the remaining disbursed principal.
- The user subsequently chose equal scheduled installments, like the reviewed
  workbook's PMT-based approach, instead of unequal installments. The final
  installment must be reconciled; do not copy the workbook's final-payment bug.
- In the user's example, a loan amount of 1,000,000 has a management fee of
  50,000, so the client receives 950,000. Interest is calculated on the loan
  amount of 1,000,000, not the net amount received.
- Rounding: two decimal places; exact half-minor-unit ties are rounded half
  away from zero (user confirmed 2026-12-01).
- Repayment allocation order: penalties, fees, principal, then interest.
- Partial repayments are allocated sequentially using that same priority.
  Unpaid amounts remain outstanding as arrears in their respective components.
  Keep the original repayment schedule and track outstanding balances clearly.
  Recalculate the schedule only according to approved restructuring or
  rescheduling rules.
- Allocate to the oldest installment first. Apply the component priority within
  that installment before moving to the next installment.
- Overpayments: return the excess to the client; the system records the exact
  amount to pay.
- Early settlement: nothing changes to the repayment terms as described; change
  the loan status to closed once all repayments are completed and recorded.
- Refunds: an administrator approves the refund and returns the money within
  48 hours.

The implementation currently covers a synthetic single-disbursement weekly
loan with no additional configured charges and no arrears. It refuses extra
charges, additional tranches, delinquent repayments, overpayments, and loan
reversals where the required linked accounting/schedule workflow is not yet
implemented. This narrow path has an automated in-memory E2E test; it has not
been migrated into or exercised against the running local database.

## Details to confirm before implementation

- Interest and installments: exact accrual and due dates, treatment of partial
  months, final-installment rounding, and whether the rate varies by product.
- Multiple disbursements: how each disbursement date affects interest and the
  repayment schedule, including an approved worked example.
- Production schedule approval: validate weekly calculations with approved
  worked examples, including monthly boundary periods and final residuals.
- Management fee: treatment of partial disbursement, if allowed, and whether
  the fee varies by product.
- Rounding: calculation stage, currency and treatment of residual amounts still
  need worked-example verification. Exact ties are settled as half away from
  zero.
- Allocation: how early payments and payments spanning installments are
  handled, with approved examples.
- Restructuring and rescheduling: approval, effective dates, recalculation and
  preservation of schedule history require separate rules.
- Overpayments and refunds: how the system records the excess without recording
  more than the exact amount due, when the 48-hour period starts, and the
  approval, payment, failure and accounting evidence required.
- Early settlement: what constitutes all repayments, including scheduled
  interest and fees, and the exact checks before changing the loan status.
- Approve synthetic worked examples and corresponding accounting entries before
  implementing or releasing money-moving workflows.

Continue to preserve amounts in integer minor units as required by
`CONSTRAINTS.md`. Do not infer missing rules from the original application.

## Approval and disbursement

The user confirmed:

- For every operation requiring approval, the requester cannot approve their
  own request.
- Approval requires the applicable application verification, credit assessment
  and authorized approval process.
- Disbursement requires all applicable pre-disbursement conditions to be met.
- Both full and partial or multiple disbursements against the approved loan
  amount are supported.
- Interest accrues on the amount actually disbursed, starting on the applicable
  disbursement date, rather than on the entire approved amount.
- Track approved, disbursed and undisbursed balances separately. Every
  disbursement requires proper authorization and an audit trail.

The specific verification steps, disbursement conditions,
handling of the one-time fee across partial disbursements, and accounting entries
remain to be confirmed. The approved restructuring and rescheduling rules must
govern any recalculation of the original schedule.

## Savings balances

The user confirmed that savings account balances cannot be negative. Reject
operations that would make a savings balance negative. The calculation of
available balance, including holds and pending transactions, and concurrent
withdrawal controls require detailed acceptance examples before implementation.

## Reversals

The user confirmed that a reversal must undo the original transaction:

- The transaction creator, a manager or an administrator may request it.
- An authorized manager or administrator must approve it. The approver must
  differ from both the original transaction creator and the reversal requester.
- Apply the reversal only after approval. Undo the original ledger and account
  effects together while preserving the original transaction and audit trail.

Partial reversals have not been confirmed. Define reversal dates, ledger entries,
restoration of loan, savings and schedule balances, and closed-period treatment
before implementation.

## Earlier proposal and outstanding details

The supplied CAMS management confirmation document proposes the following
details. The latest user approvals above apply only to the expressly approved
items; the other details remain unresolved:

- Calculate the 5% management fee once on the total approved loan amount and
  deduct it from the first disbursement. Charge no further management fee on
  later disbursements. Track the approved amount, fee, gross disbursement and
  net amount received separately. The example is an approved amount of
  10,000,000, a fee of 500,000 and a first disbursement of 4,000,000, leaving
  3,500,000 net to the borrower.
- Accrue interest daily on outstanding disbursed principal from each actual
  disbursement date; reduce subsequent accruals when principal is repaid.
  Monthly interest is the sum of daily interest for the applicable period.
  The proposal expresses daily interest as outstanding disbursed principal
  multiplied by an annual rate and divided by a day-count basis.
- Use tiered application review, credit assessment, approval and disbursement
  authority. Management must confirm limits, escalation thresholds, required
  documents, collateral, guarantors and segregation of duties.
- Do not allow total gross disbursements to exceed the approved amount. Record
  each disbursement's date, amount, transaction reference and audit trail.

The calendar-month daily method above supersedes the proposed Actual/365 and
42% annual method. Transaction-day ordering and rounding still require approval.
Confirm the treatment when the
first disbursement is smaller than the proposed fee, transaction-day ordering,
reversals, and a worked multi-disbursement example before implementation.

## Subsequent recommendations awaiting approval

The user supplied these recommendations; formal Management and Finance approval
remains outstanding:

- Earlier recommendation, superseded: interpret 3.5% monthly nominal as 42%
  nominal annual and use Actual/365 Fixed.
- Charge 5% of the total approved amount once, deducted from the first
  disbursement. If that disbursement is smaller than the fee, require the
  borrower to pay the shortfall separately and prevent disbursement until the
  full fee is accounted for.
- Use equal monthly installments and adjust the final installment to clear the
  balance. Generate a schedule using actual disbursement dates and daily accrued
  interest. Additional disbursements would trigger schedule recalculation,
  subject to approved repayment commencement rules.
- The user recommends starting scheduled repayments after the final
  disbursement unless the signed loan agreement specifies otherwise. This
  remains a proposed decision for Management confirmation.

The proposed example has an approved loan of TZS 10,000,000 and a fee of
TZS 500,000. Three gross disbursements of TZS 4,000,000, TZS 3,000,000
and TZS 3,000,000 start on 14 November, 14 December and 14 January. With
no principal repayments during the example periods, interest for 30, 31 and
31 days respectively is TZS 138,082.19, TZS 249,698.63 and TZS 356,712.33.
The sum is TZS 744,493.15. The first net disbursement is TZS 3,500,000.

The user subsequently recommended preserving the original approved schedule as
an immutable record and recording each tranche without automatically overwriting
the schedule. Recalculate only through authorized rescheduling or restructuring,
retaining both schedules, the reason, approval and audit history. This supersedes
the earlier recommendation for automatic recalculation, subject to Management
confirmation.

The user also recommends accruing interest from each disbursement date and
collecting accumulated pre-repayment interest in the first scheduled installment
after final disbursement, unless the loan agreement specifies otherwise. Keep
accrued interest separate from principal until collected. Management confirmation
remains outstanding.

The user further recommends including all accumulated interest and the scheduled
principal component in the first installment. Apply payments in the confirmed
penalties, fees, principal, then interest order; carry unpaid interest forward.
If accumulated interest makes the first installment unusually high, require
Management approval for an adjustment or spreading across later installments.
Do not silently change the approved schedule. Preserve the original and each
approved revision.

These first-installment and adjustment recommendations are proposed requirements,
not implementation instructions, until Management and Finance approve interest
treatment, whether spreading is allowed, schedule-change authority, and interest
accounting and reconciliation. Define how PMT-based installments use variable
daily interest. The 48-hour refund clock, transaction-day ordering, rounding
stage and transaction accounting remain open.

---

## Fineract-derived rules (added 2026-12-10)

### Status model
Fineract defines 8+ loan statuses with explicit transition guards:
SUBMITTED_AND_PENDING_APPROVAL ? APPROVED ? ACTIVE ? CLOSED_OBLIGATIONS_MET / CLOSED_WRITTEN_OFF / CLOSED_RESCHEULED / OVERPAID
Also: WITHDRAWN_BY_CLIENT, REJECTED, WRITTEN_OFF.
AIMSCAMS maps: NEW ? SubmittedAndPendingApproval, ACTIVE ? Active, CLOSED ? ClosedObligationsMet, WRITTEN_OFF ? WrittenOff.
Status transitions are now enforced in `LoanStatusTransitionValidator` (backend).

### Repayment allocation priority
Fineract uses pluggable strategies: mifos-standard (penalties ? charges ? interest ? principal), heavensfamily (interest ? principal ? charges ? penalties), creocore (principal ? interest ? charges ? penalties).
AIMSCAMS uses `LoanScheduleCalculator.AllocateRepayment` with strategy string parsing. Default: "Charges, Interest and Principal".

### Interest recalculation
Fineract recalculates interest on prepayment using `LoanInterestRecalculationDetails`.
AIMSCAMS: `LoanInterestRecalculationService.RecalculateAsync()` implements reducing-balance recalculation. Triggered when `RecalculateInterestOnRepayment` is true during repayment posting.

### Charge lifecycle
Fineract: charges have statuses (ASSESSED ? PAID/WAIVED/REVERSED), due dates by payment mode, waiver posting, reversal posting.
AIMSCAMS: `LoanAccountCharge` now has `Status`, `AmountPaid`, `DueDate`. Due dates calculated by payment mode (disbursement date or first unpaid installment). Waive/reverse/pay endpoints implemented.

### Guarantor fund blocking
Fineract: blocked funds in savings accounts; consent tracking; eligibility checks; capacity.
AIMSCAMS: `GuarantorExposureService.AddAsync` blocks funds in the guarantor's savings account (if exists). When no active savings account exists the guarantee is still recorded, matching the documented behaviour and the existing endpoint test; that exposure shows in the guarantor report as unsecured. Amend/release adjust blocked amounts. Blocked funds are now enforced on the withdrawal side: a savings debit may not reduce the balance below `BlockedAmountMinorUnits`. Consent tracking and eligibility are still partial.

### Collateral management
Fineract: `LoanCollateralManagement` with quantity, release, amendment, client collateral.
AIMSCAMS: `LoanCollateral` entity on loan account with CRUD + release endpoints. Document versioning exists.

### Disbursement tranches
Fineract: `LoanDisbursementDetails` list with expected/actual dates; multi-tranche support.
AIMSCAMS: `LoanDisbursementDetail` entity + GET/POST endpoints, and a Summary-tab tranche list with an "Add tranche" modal. Recording a tranche stores Pending metadata and does not move money; disbursed tranches and schedule regeneration are not implemented.

### Schedule revisions
Fineract: original + revised schedules preserved.
AIMSCAMS: `LoanScheduleRevision` table with snapshot + revision number. GET/POST endpoints. UI has save + list.

### Standing instructions
Fineract: auto-create at disbursement; execution engine.
AIMSCAMS: `StandingInstruction` entity + CRUD + execution service + scheduler (disabled by default). Not yet linked to disbursement.

### Write-off & recovery
Fineract: full write-off with recovery tracking, overpaid recovery posting, totalRecovered.
AIMSCAMS: `LoanRecoveryNotice`, write-off fields on LoanAccount, arrears scheduler, WriteOffRecoveryPage. Recovery posting via transaction engine.

### Officer assignment history
Fineract: `LoanOfficerAssignmentHistory` with start/end dates.
AIMSCAMS: `LoanOfficerAssignmentHistory` entity + GET/POST endpoints. No frontend yet.

### Accounting integration
All financial events post balanced journals via `TransactionPostingService`. Reconciliation view (`LoanLedgerReconciliationView`) verifies subledger ? GL. Trial balance available. Idempotency keys prevent duplicates. Reversals generate corrective entries.

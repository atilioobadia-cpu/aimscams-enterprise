# AIMSCAMS â†” Fineract Synchronization Plan

**Goal:** Bring AIMSCAMS Enterprise to full feature parity with Apache Fineract's core banking logic, while retaining AIMSCAMS-specific additions (Tanzania regulatory reports, universal document viewer, Mafanikio UI, branch-scoped security). Every Fineract capability must be present in AIMSCAMS; AIMSCAMS keeps its extras.

**Is it doable?** Yes. Fineract's logic is stack-agnostic (business rules, not code). We reimplement each rule in .NET + EF Core. Estimated total: ~12-16 weeks across 5 phases.

---

## Phase 0 â€” Foundation (Week 1)

**Objective:** Prepare infrastructure, tooling, and test harness for incremental gap closure.

| Task | Deliverable | Files |
|---|---|---|
| 0.1 Create a `sync-audit` checklist in `docs/` tracking each gap's status | `docs/sync-status.md` | New |
| 0.2 Add a `FineractLogic` namespace in backend for ported services | `backend/FineractLogic/` folder | New |
| 0.3 Set up backend unit test project scaffolding for new services | `backend.tests/FineractLogicTests/` | New |
| 0.4 Document each Fineract rule extracted (priority, formula, edge cases) before coding | `docs/fineract-rules/` folder | New |
| 0.5 Convert remaining UI screens (PoliciesPage, ReconciliationReportPage) to shared DetailSections | Update 2 files | Edit |

**Exit criteria:** Checklist exists; test project builds; all existing 348 tests still pass.

---

## Phase 1 â€” Core Loan Engine (Weeks 2-4)

### 1.1 Status model & transitions (DONE - backend + frontend)
- **Current:** 6 statuses (NEW, APPROVED, ACTIVE, DELINQUENT, CLOSED, WRITTEN_OFF); no transition enforcement.
- **Fineract:** 8+ statuses with explicit guards (SUBMITTEDâ†’APPROVEDâ†’ACTIVEâ†’CLOSED_OBLIGATIONS_MET/CLOSED_WRITTEN_OFF, REJECTED, WITHDRAWN).
- **Work:**
  - Add `LoanStatus` enum in `backend/Access/LoanStatus.cs` with all Fineract states.
  - Add `LoanStatusTransitionValidator` service with allowed transitions matrix.
  - Enforce in `LoanAccountService` (reject invalid transitions with 409).
  - Update `LoanDetailPage` status badge to show all states.
  - Add backend tests for each transition (valid + invalid).
- **Files:** `LoanStatus.cs`, `LoanStatusTransitionValidator.cs`, `LoanAccountService.cs`, `LoanDetailPage.tsx`, tests.

### 1.2 Repayment allocation engine (ALREADY IMPLEMENTED)
- **Current:** Components posted via `TransactionPostingService`; strategy fixed in code; Repayments tab derives from transactions.
- **Fineract:** Pluggable `LoanRepaymentScheduleTransactionProcessor` (mifos-standard, heavensfamily, creocore).
- **Work:**
  - Create `ILoanRepaymentAllocator` interface + 3 implementations (MifosStandard, HeavensFamily, CreoCore).
  - Add `RepaymentAllocationStrategy` field to `LoanProduct` (configurable).
  - Add `LoanRepaymentAllocatorFactory` selecting by strategy.
  - Wire into `TransactionPostingService.ApplyLoanPostingAsync` (replace inline allocation).
  - Add `POST /api/access/loan-accounts/{id}/repayments` endpoint (dedicated, not generic transaction).
  - Update Repayments tab to call dedicated endpoint.
  - Unit tests: each strategy with edge cases (partial, overpayment, early).
- **Files:** `ILoanRepaymentAllocator.cs`, `MifosStandardAllocator.cs`, `HeavensFamilyAllocator.cs`, `CreoCoreAllocator.cs`, `LoanRepaymentAllocatorFactory.cs`, `TransactionPostingService.cs`, `Program.cs`, `LoanDetailPage.tsx`, tests.

### 1.3 Interest recalculation engine (DONE - service + trigger wired)
- **Current:** `RecalculateInterestOnRepayment` flag exists; `InterestAccrualAutomation` handles accrual; no recalculation on prepayment.
- **Fineract:** `LoanInterestRecalculationDetails` entity; recalculation on prepayment with `interestRecalculatedOn` date.
- **Work:**
  - Create `LoanInterestRecalculationService` that recomputes schedule interest when a prepayment occurs.
  - Add `LoanInterestRecalculationDetails` entity (EF migration).
  - Trigger recalculation in repayment posting when flag is true.
  - Update Schedule tab to show recalculated installments.
  - Unit tests.
- **Files:** `LoanInterestRecalculationService.cs`, `LoanInterestRecalculationDetails.cs`, migration, `TransactionPostingService.cs`, `LoanDetailPage.tsx`, tests.

### 1.4 Charge waiver / reversal
- **Current:** `LoanAccountCharge` copied from product; add endpoint; no waiver/reversal/settlement tracking.
- **Fineract:** Charge status (ASSESSEDâ†’PAID/WAIVED/REVERSED); waiver posting; reversal posting; duplicate prevention.
- **Work:**
  - Add `ChargeStatus` enum + fields (`AmountPaid`, `DueDate`, `Status`) to `LoanAccountCharge`.
  - EF migration.
  - Add endpoints: `POST /charges/{id}/waive`, `POST /charges/{id}/reverse`, `POST /charges/{id}/pay`.
  - Each posts corrective journal entries via `TransactionPostingService`.
  - Duplicate prevention: check existing charges before assessment.
  - Update Charges tab: status column, action menu (View/Edit/Pay/Waive/Reverse).
  - Update `buildViewerItem` to include charge status.
- **Files:** `LoanAccountCharge.cs` (update), migration, `Program.cs`, `LoanDetailPage.tsx`, tests.

**Phase 1 exit criteria:** Status transitions enforced; repayment allocation pluggable; interest recalculation works; charges can be waived/reversed. All backend tests pass.

---

## Phase 2 â€” Guarantors, Collateral, Disbursement (Weeks 5-7)

### 2.1 Guarantor fund blocking (DONE - backend + amend/release UI)
- **Current:** `LoanGuarantor` entity; Add/List/Aggregate; no fund blocking.
- **Fineract:** Blocked funds in savings accounts; consent; eligibility; capacity.
- **Work:**
  - Add `BlockedAmountMinorUnits` to `SavingsAccount`.
  - EF migration.
  - Extend `GuarantorExposureService.AddAsync`: find guarantor's savings account, block funds, record audit event.
  - Add `ReleaseGuarantorAsync`: unblock funds on loan closure.
  - Add `AmendGuarantorAsync`: change amount, adjust blocked funds.
  - Add endpoints: `PUT /guarantors/{id}`, `DELETE /guarantors/{id}` (with release).
  - Eligibility check: guarantor must have sufficient available balance.
  - Consent tracking: add `ConsentRecorded` flag.
  - Update Guarantors tab: show blocked funds, action menu (Amend/Release/Enforce).
- **Files:** `SavingsAccount.cs` (update), migration, `GuarantorExposureService.cs`, `Program.cs`, `LoanDetailPage.tsx`, tests.

### 2.2 Collateral management on loan account (DONE)
- **Current:** Collateral on loan application only.
- **Fineract:** `LoanCollateralManagement` on loan account with quantity, release, amendment.
- **Work:**
  - Create `LoanCollateral` entity on loan account (move from application).
  - EF migration.
  - Add CRUD endpoints: `GET/POST/PUT/DELETE /loan-accounts/{id}/collaterals`.
  - Add release endpoint with audit.
  - Update Documents tab or add Collateral tab (per Fineract, collateral is part of guarantors tab).
  - Collateral document versioning already exists (from prior work).
- **Files:** `LoanCollateral.cs`, migration, `Program.cs`, `LoanDetailPage.tsx`, tests.

### 2.3 Disbursement tranches (DONE)
- **Current:** Single disbursement; multi-tranche rejected.
- **Fineract:** `LoanDisbursementDetails` list; expected/actual dates; undisbursed not overdue.
- **Work:**
  - Create `LoanDisbursementDetail` entity.
  - EF migration.
  - Add endpoints: `GET/POST /loan-accounts/{id}/disbursements`.
  - Update schedule generation to handle tranche dates.
  - Update `isDisbursementMissed` logic.
  - Update LoanDetailPage Summary (disbursement details section).
- **Files:** `LoanDisbursementDetail.cs`, migration, `LoanAccountService.cs`, `LoanScheduleCalculator.cs`, `Program.cs`, `LoanDetailPage.tsx`, tests.

### 2.4 Status transitions enforcement (DONE - backend)
- **Current:** No backend enforcement.
- **Fineract:** Explicit transition matrix.
- **Work:**
  - Create `LoanStatusTransitionValidator` with allowed transitions.
  - Enforce in `LoanAccountService` (return 409 on invalid).
  - Update frontend to disable buttons based on status.
- **Files:** `LoanStatusTransitionValidator.cs`, `LoanAccountService.cs`, `LoanDetailPage.tsx`, tests.

**Phase 2 exit criteria:** Guarantor fund blocking works; collateral managed on loan account; multi-tranche disbursement works; status transitions enforced.

---

## Phase 3 â€” Schedule, Standing Instructions, History (Weeks 8-10)

### 3.1 Schedule revisions (DONE - backend + frontend)
- **Current:** `Version` field on installment; single schedule.
- **Fineract:** Original + revised schedules preserved.
- **Work:**
  - Create `LoanScheduleRevision` table (stores snapshot of schedule at revision time).
  - On restructuring, copy current schedule to revision, regenerate.
  - Add `GET /loan-accounts/{id}/schedule/revisions` endpoint.
  - Update Schedule tab with revision selector (dropdown).
- **Files:** `LoanScheduleRevision.cs`, migration, `Program.cs`, `LoanDetailPage.tsx`, tests.

### 3.2 Standing instructions (DONE - CRUD + execution service + scheduler + disbursement linkage)
- **Current:** Text field on client; AutoDebitPage; not linked to disbursement.
- **Fineract:** Auto-create at disbursement; execution engine.
- **Work:**
  - Link standing instruction creation to disbursement flow.
  - Add execution engine (scheduled job) for auto-deductions.
  - Update LoanDetailPage Standing instructions section to show actual records.
- **Files:** `StandingInstruction.cs`, migration, `Program.cs`, `LoanDetailPage.tsx`, tests.

### 3.3 Officer assignment history (DONE)
- **Current:** `LoanOfficerName` string only.
- **Fineract:** `LoanOfficerAssignmentHistory` with start/end dates.
- **Work:**
  - Create `LoanOfficerAssignmentHistory` entity.
  - Add endpoints: `GET/POST /loan-accounts/{id}/officer-assignments`.
  - Update Summary tab to show officer history.
- **Files:** `LoanOfficerAssignmentHistory.cs`, migration, `Program.cs`, `LoanDetailPage.tsx`, tests.

### 3.4 Write-off recovery posting (DONE - page + transaction posting exist; status button wired)
- **Current:** Recovery notices, write-off fields, arrears scheduler.
- **Fineract:** Full write-off with recovery tracking, overpaid recovery posting.
- **Work:**
  - Complete write-off posting flow (journal entries).
  - Add recovery allocation on payment after write-off.
  - Update History tab to show write-off/recovery events.
- **Files:** `TransactionPostingService.cs`, `LoanDetailPage.tsx`, tests.

### 3.5 Charge settlement tracking (DONE)
- **Current:** `LoanAccountCharge` has no AmountPaid/DueDate/Status.
- **Fineract:** Full charge lifecycle.
- **Work:**
  - Add `AmountPaid`, `DueDate`, `Status` to `LoanAccountCharge`.
  - Calculate due dates by payment mode.
  - Update Charges tab columns (Amount Paid, Due Date, Status).
- **Files:** `LoanAccountCharge.cs` (update), migration, `LoanDetailPage.tsx`, tests.

**Phase 3 exit criteria:** Schedule revisions work; standing instructions linked; officer history tracked; write-off recovery posts correctly.

---

## Phase 4 â€” Polish & UI (Weeks 11-12)

### 4.1 Convert remaining UI screens
- PoliciesPage, ReconciliationReportPage â†’ shared `DetailSections`.

### 4.2 Full regression test suite
- Run all Playwright + backend tests.
- Fix any regressions.

### 4.3 Documentation
- Update `financial-rules.md`, `owner-decisions.md` with Fineract-derived rules.
- Update `10_CURRENT_IMPLEMENTATION_AUDIT.md`.

---

## Phase 5 â€” Verification & Sign-off (Week 13)

- Per-screen QA verification.
- Reconciliation between Summary, Transactions, Schedule, Repayments, Charges, GL, Reports.
- Performance testing.
- Security review.
- Final report.

---

## Summary

| Phase | Duration | Focus | Deliverables |
|---|---|---|---|
| 0 | 1 week | Foundation | Checklist, test scaffolding, doc folder |
| 1 | 3 weeks | Core loan engine | Status transitions, repayment allocation, interest recalc, charge waiver |
| 2 | 3 weeks | Guarantors, collateral, disbursement | Fund blocking, collateral mgmt, tranches, status enforcement |
| 3 | 3 weeks | Schedule, standing instructions, history | Revisions, standing instructions, officer history, write-off |
| 4 | 2 weeks | UI polish & tests | Convert screens, full regression |
| 5 | 1 week | Verification & sign-off | QA, reconciliation, report |

**Total: ~13 weeks**

**Feasibility: Yes.** Each gap is a well-defined business rule extractable from Fineract's Java source. We reimplement in .NET + EF Core. No stack change needed. The work is incremental and testable at each step.

**First action:** Start Phase 1.1 (Status model & transitions) â€” lowest risk, highest clarity. Want me to begin?
---

## 14. Accounting, COA & Journal linkage (mandatory in every phase)

**Rule:** No phase is complete unless every financial event it introduces posts correctly to the General Ledger, reconciles with the subledger, and is reflected in COA/trial balance. This applies to ALL phases, not just Phase 4.

### 14.1 Phase 1 — Core loan engine

| Task | Accounting requirement |
|---|---|
| 1.1 Status transitions | No new postings; verify status changes don't create phantom entries. Audit event recorded. |
| 1.2 Repayment allocation | Each repayment allocation (principal/interest/charges/penalties) must post a balanced journal: Debit Cash/Bank, Credit Loan Receivable (principal), Credit Interest Income, Credit Fee Income, Credit Penalty Income. Overpayment ? Credit Suspense. Journal must balance (debit = credit). Reconciliation view updated. |
| 1.3 Interest recalculation | Recalculation adjusts accrued interest: Debit Interest Receivable, Credit Interest Income (reversal) for the delta. Schedule-derived interest must reconcile with GL interest account. |
| 1.4 Charge waiver/reversal | Waiver: Debit Charge Income, Credit Charge Receivable (or Loan Receivable). Reversal: reverse original charge posting. Both must post balanced journals and update charge summary. |

### 14.2 Phase 2 — Guarantors, collateral, disbursement

| Task | Accounting requirement |
|---|---|
| 2.1 Guarantor fund blocking | **No transfer** — blocked funds are a restriction, not a posting. But available balance must reflect blocked amount. Audit event recorded. Reconciliation: blocked funds total must match guarantor obligations. |
| 2.2 Collateral management | No posting (collateral is security, not an asset transfer). Collateral valuation may affect provisioning (future). Audit event recorded. |
| 2.3 Disbursement tranches | Each tranche posts: Debit Loan Receivable, Credit Cash/Bank, Credit Management Fee Income (if charged at disbursement). Schedule regenerated. Journal must balance per tranche. |
| 2.4 Status transitions | No new postings; verify no phantom entries on status change. |

### 14.3 Phase 3 — Schedule, standing instructions, history

| Task | Accounting requirement |
|---|---|
| 3.1 Schedule revisions | On restructuring: reverse original schedule accruals, post revised schedule accruals. Net effect must reconcile. Journal entries for any fee/interest adjustment. |
| 3.2 Standing instructions | Auto-deduction posts a repayment transaction (same as manual repayment: principal/interest/charges allocation + journal). Idempotency key prevents duplicate. |
| 3.3 Officer history | No posting. Audit event only. |
| 3.4 Write-off & recovery | Write-off: Debit Loan Loss Provision, Credit Loan Receivable (principal), Credit Interest Receivable. Recovery: Debit Cash, Credit Recovery Income, reduce provision. Both must balance. |
| 3.5 Charge settlement | Charge payment posts: Debit Cash, Credit Charge Receivable (or Fee Income if assessed). Update charge AmountPaid and Status. |

### 14.4 Phase 4 — Polish & verification

| Task | Accounting requirement |
|---|---|
| 4.1 UI conversion | No backend changes. |
| 4.2 Full regression | Verify reconciliation: Summary ? Transactions ? Schedule ? Repayments ? Charges ? Loan Subledger ? GL Control Accounts ? Trial Balance ? Reports. |
| 4.3 Documentation | Update `financial-rules.md` with Fineract-derived allocation/provisioning rules. |

### 14.5 Cross-cutting accounting checks (every phase)

1. **Journal balance:** Every posting must have total debit = total credit. Enforced in `TransactionPostingService` (already exists).
2. **Subledger ? GL reconciliation:** `LoanLedgerReconciliationView` must show zero variance after each phase's changes.
3. **Trial balance:** `ComprehensiveTrialBalancePage` must remain balanced.
4. **COA integrity:** No new ledger codes introduced without COA entry. All postings target existing ledgers.
5. **Idempotency:** Duplicate payment requests/callbacks must not create duplicate journals (already enforced via idempotency key).
6. **Reversal correctness:** Every reversal must generate a corrective journal that nets to zero with the original.
7. **Decimal precision:** All money in minor units (long). No floating point. Already enforced.
8. **Audit trail:** Every financial event records an `AuditEvent` with actor, timestamp, entity, outcome.

### 14.6 Verification per phase (mandatory)

After each phase, run:
1. Backend unit tests for new services.
2. `dotnet test` (all 348+ tests).
3. Reconciliation check: `GET /api/accounting/reconciliation` ? `IsReconciled = true`.
4. Trial balance check: total debits = total credits.
5. Playwright affected tests.
6. Manual verification of journal entries in GL book.

**No phase is signed off without all 6 checks passing.**
















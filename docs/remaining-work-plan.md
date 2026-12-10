# AIMSCAMS ↔ Fineract — Remaining Work Plan

**Date:** 2026-12-10
**Branch:** `codex/aimscams-ui-redesign` (pushed, up to date)
**Backend tests:** 348 passing
**Frontend tests:** 316 passing

---

## Current state summary

| Phase | Status |
|---|---|
| Phase 0 — Foundation | ⚠️ Partially done (UI conversions done; checklist/namespace/scaffolding missing) |
| Phase 1 — Core Loan Engine | ✅ Done (1.1-1.4 all complete) |
| Phase 2 — Guarantors, Collateral, Disbursement | ✅ Backend done; frontend wiring partial |
| Phase 3 — Schedule, Standing Instructions, History | ✅ Backend done; frontend wiring partial |
| Phase 4 — Polish & UI | ✅ Mostly done (conversions + regression done; docs partially) |
| Phase 5 — Verification & Sign-off | ❌ Not started |

---

## Remaining work items

### A. Backend wiring gaps (high value)

#### A1. Interest recalculation trigger (Medium effort, High value)
- **Current:** `LoanInterestRecalculationService.RecalculateAsync()` exists but is never called. `LoanScheduleCalculator.ValidateTerms()` throws "not supported" when `RecalculateInterestOnRepayment` is true.
- **Work:**
  1. Remove the throw in `ValidateTerms` (allow the flag).
  2. Call `RecalculateAsync` after a repayment is posted in `TransactionPostingService.ApplyLoanPostingAsync` (when `loan.RecalculateInterestOnRepayment` is true).
  3. Update Schedule tab to fetch and display recalculated installments (frontend).
  4. Add backend unit test: repayment on recalc-enabled loan → interest redistributed.
- **Files:** `LoanScheduleCalculator.cs`, `TransactionPostingService.cs`, `LoanDetailPage.tsx`, tests.
- **Accounting:** Recalculation adjusts accrued interest: Debit Interest Receivable, Credit Interest Income (reversal) for the delta. Schedule-derived interest must reconcile with GL interest account.

#### A2. Standing instructions execution engine (Medium effort, Medium value)
- **Current:** CRUD endpoints exist; LoanDetailPage displays list. No auto-execution, no linkage to disbursement.
- **Work:**
  1. Add `StandingInstructionScheduler` (hosted service, like `InterestAccrualScheduler`).
  2. On disbursement, auto-create standing instruction if `CreateStandingInstructionAtDisbursement` is true.
  3. Execution: iterate active standing instructions, post repayment transaction (principal/interest/charges), mark as executed.
  4. Add `LastExecutedAt`, `ExecutionCount` to `StandingInstruction`.
  5. Update Standing instructions section to show execution history.
- **Files:** `StandingInstructionScheduler.cs`, `StandingInstruction.cs` (update), `TransactionPostingService.cs`, `LoanDetailPage.tsx`, migration, tests.
- **Accounting:** Auto-deduction posts a full repayment journal (Debit Cash, Credit Loan Receivable/Interest/Fee). Idempotency key prevents duplicates.

#### A3. Write-off recovery posting (Medium effort, Medium value)
- **Current:** WriteOffRecoveryPage posts via transaction engine; LoanAccount has write-off fields; recovery notices tracked. But recovery allocation on payment after write-off is unclear.
- **Work:**
  1. Verify `TransactionPostingService` handles `RECOVERY` operation (already exists at line ~1029).
  2. Ensure recovery amount is allocated to `RecoveredAfterWriteOffMinorUnits`.
  3. Update History tab to show write-off/recovery events (already fetches audit events).
  4. Add recovery allocation logic: recovery → reduce provision, post to recovery income.
- **Files:** `TransactionPostingService.cs` (verify), `LoanDetailPage.tsx`, tests.
- **Accounting:** Recovery: Debit Cash, Credit Recovery Income, reduce Loan Loss Provision. Must balance.

#### A4. Disbursement tranches (Medium effort, Medium value)
- **Current:** `LoanDisbursementDetail` entity + GET/POST endpoints. No schedule regeneration on tranche. No frontend.
- **Work:**
  1. Add `PUT /disbursements/{id}` (update expected date/amount).
  2. Add `POST /disbursements/{id}/disburse` (mark as disbursed, set actual date).
  3. On disburse: regenerate schedule using `LoanScheduleCalculator.BuildSchedule` with new disbursement date.
  4. Update `isDisbursementMissed` logic.
  5. Frontend: Disbursement details section in Summary tab (show tranche list, Add tranche button).
- **Files:** `Program.cs`, `LoanAccountService.cs`, `LoanScheduleCalculator.cs`, `LoanDetailPage.tsx`, tests.
- **Accounting:** Each tranche posts: Debit Loan Receivable, Credit Cash, Credit Management Fee (if charged at disbursement). Journal must balance per tranche.

#### A5. Collateral management (Medium effort, Medium value)
- **Current:** `LoanCollateral` entity + CRUD/release endpoints. No frontend.
- **Work:**
  1. Add frontend Collateral section (in Guarantors tab or new section).
  2. Add release/amend buttons.
  3. Collateral document versioning (already exists on application; link to loan collateral).
- **Files:** `LoanDetailPage.tsx`, tests.
- **Accounting:** No posting (collateral is security). Audit event only.

#### A6. Officer assignment history (Low effort, Low value)
- **Current:** `LoanOfficerAssignmentHistory` entity + GET/POST endpoints. No frontend.
- **Work:**
  1. Add officer history display in Summary tab.
  2. Add "Change officer" button.
- **Files:** `LoanDetailPage.tsx`, tests.
- **Accounting:** No posting. Audit event only.

### B. Frontend wiring (medium effort)

#### B1. Guarantor fund blocking UI
- Show blocked funds column (already in guarantor table).
- Add amend/release/enforce buttons.
- Add consent tracking checkbox.
- Eligibility check: show available balance.
- **Files:** `LoanDetailPage.tsx` (Guarantors tab).

#### B2. Schedule revisions UI
- Add revision selector dropdown in Schedule tab.
- Add "Save revision" button.
- Show revision list with date/reason.
- **Files:** `LoanDetailPage.tsx` (Schedule tab).

#### B3. Disbursement tranches UI
- Show tranche list in Summary (Disbursement details section).
- Add "Add tranche" button + modal.
- **Files:** `LoanDetailPage.tsx` (Summary tab).

#### B4. Collateral UI
- Show collateral list in Guarantors tab or new section.
- Add "Add collateral" button + modal.
- **Files:** `LoanDetailPage.tsx`.

#### B5. Officer history UI
- Show officer history in Summary tab.
- Add "Change officer" button.
- **Files:** `LoanDetailPage.tsx`.

### C. Documentation (low effort)

#### C1. Update financial-rules.md
- Add Fineract-derived rules: repayment allocation priority, interest recalculation, charge waiver, guarantor fund blocking, schedule revision, write-off recovery.

#### C2. Update owner-decisions.md
- Document decisions on: multi-tranche disbursement, guarantor fund blocking, charge waiver, schedule revisions.

#### C3. Update 10_CURRENT_IMPLEMENTATION_AUDIT.md
- Mark implemented items as done.

#### C4. Create sync-status.md checklist
- Track each gap's status (Done/Partial/Missing).

### D. Phase 0 infrastructure (low priority)

#### D1. FineractLogic namespace
- Create `backend/FineractLogic/` folder for ported services.

#### D2. Test scaffolding
- Create `backend.tests/FineractLogicTests/` folder.

#### D3. Document Fineract rules
- Create `docs/fineract-rules/` folder with extracted rules.

### E. Phase 5 — Verification & Sign-off

#### E1. Per-screen QA
- Verify all 8 tabs with real data.

#### E2. Reconciliation check
- Run `GET /api/accounting/reconciliation` → `IsReconciled = true`.

#### E3. Trial balance check
- Verify total debits = total credits.

#### E4. Performance testing
- Load test with k6.

#### E5. Security review
- Verify permissions on all new endpoints.

#### E6. Final report
- Audit table, measured values, formatting decisions, stacked-modal finding, blockers.

---

## Recommended execution order (by impact/effort)

### Sprint 1 (Week 1-2): High-value backend wiring
1. **A1** Interest recalculation trigger (remove throw, wire into posting, update Schedule tab)
2. **B2** Schedule revisions UI (selector + save button)
3. **B1** Guarantor fund blocking UI (blocked funds display + amend/release)

### Sprint 2 (Week 3-4): Medium-value backend + UI
4. **A4** Disbursement tranches (schedule regeneration + UI)
5. **A5** Collateral management (UI)
6. **A6** Officer assignment history (UI)
7. **A2** Standing instructions execution engine

### Sprint 3 (Week 5-6): Polish & verification
8. **A3** Write-off recovery posting (verify + complete)
9. **B3-B5** Frontend wiring batch (remaining UI)
10. **C1-C4** Documentation
11. **E1-E6** Phase 5 verification

### Sprint 4 (Week 7): Sign-off
12. Full regression (backend + frontend)
13. Final report
14. Push & PR

---

## Estimated effort

| Sprint | Duration | Focus |
|---|---|---|
| Sprint 1 | 2 weeks | Interest recalculation + Schedule revisions UI + Guarantor UI |
| Sprint 2 | 2 weeks | Disbursement tranches + Collateral UI + Officer history UI + Standing instructions engine |
| Sprint 3 | 2 weeks | Write-off recovery + remaining UI + Documentation |
| Sprint 4 | 1 week | Full regression + verification + sign-off |

**Total: ~7 weeks to complete all remaining items**

---

## What's already done (no action needed)

| Item | Status |
|---|---|
| Repayment allocation engine | ✅ Strong (LoanScheduleCalculator + strategy string) |
| Status model & transitions | ✅ Strong (backend + frontend) |
| Charge waiver/reversal | ✅ Done (backend + UI) |
| Schedule revisions (backend) | ✅ Done |
| Interest recalculation (backend) | ✅ Done (service + endpoint) |
| Standing instructions (backend + display) | ✅ Done |
| Officer assignment history (backend) | ✅ Done |
| Write-off recovery (backend + page) | ✅ Done |
| Charge settlement tracking | ✅ Done |
| Disbursement tranches (backend) | ✅ Done |
| Collateral management (backend) | ✅ Done |
| Guarantor fund blocking (backend) | ✅ Done |
| Status transition buttons (frontend) | ✅ Done |
| Shared DetailSections component | ✅ Done |
| UI conversions (8 screens) | ✅ Done |
| Full regression (316/316) | ✅ Done |
| Backend tests (348/348) | ✅ Done |
| Pushed to origin | ✅ Done |

---

*This plan covers all remaining gaps identified in the Fineract comparison. Each item includes backend + frontend + accounting + testing. No phase is signed off without all verification checks passing.*
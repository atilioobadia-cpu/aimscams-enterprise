# AIMSCAMS ↔ Fineract — Remaining Work Plan

> **Status correction:** The checklist and completion claims below are historical
> and must not be used for sign-off. Follow the authoritative current sequence
> in `docs/sync-plan.md`; this file's sequence is superseded. The Fineract fork is
> a reference, not approval of accounting examples.
> Use owner-approved decisions and existing saved institution/product settings.
> Escalate only a demonstrated missing or contradictory approval/configuration;
> do not re-request decisions already recorded by the owner.

> **Roadmap authority:** The ordered, gate-based implementation plan is now
> `docs/sync-plan.md` → **Authoritative implementation roadmap**. Its owner
> decisions, parity classifications, acceptance evidence and gate rules supersede
> the older sequence in this file. Preserve this file's migration investigation
> notes as evidence; do not use its historical status table as current sign-off.

## Phase 1 baseline: migration investigation

The latest checked-in migration designer is
`20261209043735_DocumentIntegrityAndCollateralRevisions.Designer.cs`. A
source comparison with `EnterpriseDbContextModelSnapshot.cs` found six entity
types present only in the snapshot: `LoanCollateral`, `LoanDisbursementDetail`,
`LoanInterestRecalculationDetails`, `LoanOfficerAssignmentHistory`,
`LoanScheduleRevision` and `StandingInstruction`. It also found added properties
on `LoanAccount`, `LoanAccountCharge`, `SavingsAccount` and `LoanProduct`.
This is a preliminary model comparison, not a complete migration or database
audit; indexes, constraints, types and prior manual schema changes still need
review.

Do not apply a repair to an existing database until its migration history and
actual schema have been inspected and a backup and recovery plan are approved.
First generate and inspect the repair against the last migration target model,
then test fresh creation and an upgrade on isolated synthetic PostgreSQL
databases. A model-snapshot-only check cannot prove that a migration exists.

An EF-generated candidate was produced outside the repository by comparing the
current model with the last migration target. On 2026-12-10, an isolated
PostgreSQL 17 cluster successfully applied the existing migration chain and then
the candidate to an empty synthetic database. This demonstrates only that this
candidate can be applied to an empty baseline. It does not validate existing
data, databases with manual schema changes, financial semantics, or rollback.
The checked-in repair fails closed when existing loan charges or guarantees
would require a historical backfill. On an isolated PostgreSQL cluster, a fresh
migration and an upgrade from `20261201135119_AddJournalLineComponent` both
succeeded. A separate synthetic database with a guarantor rejected the repair
without recording the migration or adding the new savings column. Databases
with manually added schema or historical data still require an individual
inventory and reviewed migration strategy.

The separately documented WSL development database was inspected read-only on
2026-12-10. Its latest migration was
`20261201135119_AddJournalLineComponent` (36 migration history rows). The six
servicing tables and six columns listed by the candidate were absent.
`LoanAccounts`, `LoanAccountCharges` and `SavingsAccounts` each had zero rows
at that time. These observations apply only to that development database and
do not establish the state of another database or remain valid after new data
is entered. No migrations were applied to it.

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

#### A0. Controls verified on 2026-12-10
- Savings withdrawals and debits now refuse to consume balances blocked for loan guarantees (`TransactionPostingService.ApplySavingsPostingAsync`); covered by `SavingsPostingTests.Savings_withdrawal_cannot_consume_balance_blocked_for_guarantees`.
- Guarantor create/amend keep the documented rule: funds are blocked when an active savings account exists; a guarantee without savings is still recorded, so members without deposits are not silently rejected.
- Guarantor create now returns 400 with the reason instead of a 500 when a business rule fails.
- Nested modals opened from a page inside a `showModal()` dialog were unreachable because the portal mounted on `document.body`, below the browser top layer. `Modal` now portals into the open modal dialog. This affected Add charge, Add guarantor, Add collateral, Upload document, Amend guarantor, and Add tranche.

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
- **Current:** CRUD endpoints exist; LoanDetailPage displays list. Execution is deliberately fail-closed: the service throws and the endpoint returns 409. The scheduler defaults to disabled because no `StandingInstructions` configuration section exists.
- **Blocking decisions:** the source account to debit, the amount due per run, the run frequency, and the idempotency key scheme are not approved. Until they are, enabling execution would invent financial behaviour.
- **Work:**
  1. Record approved rules for source account, amount, frequency, and idempotency.
  2. Execution: build a repayment through `CreateTransactionRequest` so the existing validation, allocation, journal, and audit paths apply; never write balances directly.
  3. Auto-create on disbursement only after the source-account rule is approved.
  4. Update Standing instructions section to show execution history.
- **Files:** `StandingInstructionScheduler.cs`, `StandingInstruction.cs` (update), `TransactionPostingService.cs`, `LoanDetailPage.tsx`, migration, tests.
- **Accounting:** Auto-deduction posts a full repayment journal (Debit Cash, Credit Loan Receivable/Interest/Fee). Idempotency key prevents duplicates.

#### A3. Write-off recovery posting (Medium effort, Medium value)
- **Current:** Implemented and covered by `TransactionEndpointTests` (`POST /api/transactions` with a `RECOVERY` operation): recovery requires `WRITTEN_OFF` status, principal-only allocation, the amount capped at written-off principal minus amounts already recovered, an aged recovery notice (14-day period), and a cash/`RecoveryIncome` line pair pointing at the provisioning rule's income ledger. Posting increments `RecoveredAfterWriteOffMinorUnits`, writes the `loan-recovery-posted` audit event, and reconciles the recovery subledger against the `RecoveryIncome` journal component.
- **Remaining:** the write-off UI path and history display are separate from the posting engine; schedule/provision presentation is still manual.
- **Files:** `TransactionPostingService.cs` (verify), `LoanDetailPage.tsx`, tests.
- **Accounting:** Recovery: Debit Cash, Credit Recovery Income, reduce Loan Loss Provision. Must balance.

#### A4. Disbursement tranches (Medium effort, Medium value)
- **Current:** `LoanDisbursementDetail` entity + GET/POST endpoints, and the Summary tab now shows the tranche list with an "Add tranche" modal. Saving a tranche writes **Pending** metadata only; it deliberately does not move money or write a journal. Marking a tranche disbursed still posts nothing, so it is not exposed in the UI.
- **Work:**
  1. Add `PUT /disbursements/{id}` (update expected date/amount).
  2. Add `POST /disbursements/{id}/disburse` (mark as disbursed, set actual date).
  3. On disburse: regenerate schedule using `LoanScheduleCalculator.BuildSchedule` with new disbursement date.
  4. Update `isDisbursementMissed` logic.
  5. ~~Frontend: Disbursement details section in Summary tab (show tranche list, Add tranche button).~~ Done, pending-only.
  6. Post each tranche through the authorized disbursement path so the ledger matches the tranche record.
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

# AIMSCAMS Enterprise vs Apache Fineract â€” Comparative Gap Analysis

> **Historical comparison only:** This file compared against the personal fork
> `atilioobadia-cpu/mfi` on `develop`, not the pinned Apache upstream release.
> Its endpoint counts, statuses and completion claims are not current sign-off.
> Use [`11_FINERACT_PARITY_MATRIX.md`](../aimscams-regulatory-intelligence/11_FINERACT_PARITY_MATRIX.md)
> for the current Apache Fineract 1.14.0 baseline and implementation status.

**Date:** 2026-12-09
**AIMSCAMS repo:** `C:\Users\atili\aimscams-enterprise` (branch `codex/aimscams-ui-redesign`)
**Fineract repo:** https://github.com/atilioobadia-cpu/mfi-sacco (fork of apache/fineract, `develop`)

---

## 1. Architecture comparison

| Dimension | Apache Fineract (upstream) | AIMSCAMS Enterprise |
|---|---|---|
| Backend | Java / Spring Boot, Gradle multi-module | .NET 10, single API project (`backend/`) |
| Frontend | None (API-only; Mifos X is separate) | React + TypeScript + Vite (`src/`) |
| Database | PostgreSQL / MySQL / MariaDB | PostgreSQL (EF Core) |
| Auth | Basic auth + tenant header, OAuth2 optional | Cookie + CSRF + OTP, role/branch grants |
| Multi-tenancy | Tenant-per-DB (tenant identifier header) | InstitutionId + branch scope in every query |
| Deployment | JAR/WAR, Docker, Kubernetes | Manual API + Vite preview (dev) |
| Testing | Integration tests, E2E, testcontainers | Playwright (frontend), xUnit (backend) |

Key takeaway: Fineract is a **backend-only core banking engine** with a much deeper domain model and a large test suite. AIMSCAMS is a **full-stack product** with a richer UI but a thinner backend (202 endpoints vs Fineract's thousands).

---

## 2. Domain module comparison

| Domain | Fineract (upstream) | AIMSCAMS | Status |
|---|---|---|---|
| Client / Member | Full lifecycle, KYC, documents, addresses, family, charges, identifiers | Registration, KYC docs, verification reports, member exit | Partial â€” missing family/identifiers, advanced KYC |
| Groups | Group management, meetings, roles | GroupMembership page | Partial |
| Loan products | Extensive (interest methods, charges, collateral, guarantor rules, provisioning, accounting mappings) | LoanProductFormPage, charges, settings | Partial â€” missing advanced charge mappings, accounting mappings |
| Loan applications | Application workflow, stages, approval, documents, collateral, guarantors, credit assessment | LoanApplicationsPage (wizard, tabs, documents, approval) | Good parity on UI; backend approval/credit assessment thinner |
| Loan accounts | Disbursement, schedule, repayments, charges, guarantors, documents, history, restructuring, write-off, recovery, rescheduling | LoanDetailPage with 8 tabs (Summary, Transactions, Schedule, Repayments, Charges, Guarantors, Documents, History) | Good UI parity; backend thinner (charges copied from product, no rescheduling endpoint) |
| Loan schedule | Multiple methods, grace, holidays, revisions, indicative vs actual | Persisted installments, status filter, Download | Partial â€” missing schedule revisions, holiday exclusion advanced |
| Repayments | Full/partial/early/advance/excess, reversals, allocation rules | Derived from transactions | Partial â€” no dedicated repayment endpoint, allocation logic in frontend |
| Charges | Assessment, settlement, waiver, reversal, duplicate prevention | Charges list + Add charge | Partial â€” no waiver/reversal, no due-date calculation by payment mode |
| Guarantors | Add/amend/release/enforce, blocked funds, consent, eligibility, capacity | Add guarantor (client ID + amount), list | Partial â€” missing eligibility, consent, amendment, release, fund blocking sync |
| Collateral | Asset tracking, document versions, valuation | Collateral on loan application | Partial |
| Savings products | Full product config, interest, charges | SavingsProductPage | Partial |
| Savings accounts | Deposits, withdrawals, transfers, interest posting, charges, dormancy | SavingsPage (list + detail) | Partial â€” missing interest posting, dormancy |
| Shares | Share accounts, dividends, purchases | SharesDepositDialog | Partial |
| Transactions | Maker-checker, reversals, idempotency, journal posting | TransactionDialog, EntriesPage, imports | Good â€” strong on posting/idempotency |
| Accounting / GL | Full COA, journal entries, trial balance, reconciliation, period close | ChartOfAccounts, Entries, Ledger, TrialBalance, reports | Good parity |
| Standing instructions | Auto-debit, deductions | AutoDebitPage | Partial |
| Documents | Upload, versioning, preview, universal viewer | Universal viewer (PDF/Word/Excel/CSV/images/text) | Good parity; Fineract has document store + versioning |
| Audit / History | Full audit trail, entity changes | AuditEvents, History tab | Partial â€” AIMSCAMS thinner |
| Reports | Extensive (loan, savings, client, accounting, regulatory, MSP) | Very extensive report pages + hubs | Good parity; AIMSCAMS has many report pages |
| Users / Roles / Branches | Staff, roles, permissions, offices | User/Role/Branch management | Good parity |
| Notifications / Messaging | SMS, email, templates | MessagesPage, notifications | Partial |
| COB / Batch jobs | Close of business, batch framework | SchedulerAdminPage | Partial |
| Regulatory (Tanzania) | N/A (generic) | MSP01-MSP11, TCDC/BoT returns | AIMSCAMS advantage (Tanzania-specific) |
| Multi-branch / tenant | Offices, staff assignment | Branch scoping, institution | Good parity |

---

## 3. Gaps: Fineract has, AIMSCAMS missing

### High priority
1. **Repayment allocation engine** â€” Fineract allocates repayments to principal/interest/charges/penalties/overpayment with documented priority. AIMSCAMS derives repayments from transactions and shows components, but allocation rules and reversals are not fully implemented.
2. **Schedule revisions** â€” Fineract preserves original and revised schedules. AIMSCAMS has a single schedule; no revision history.
3. **Guarantor fund blocking sync** â€” Fineract blocks/unblocks funds in savings accounts and reflects withdrawal restrictions. AIMSCAMS records guarantors but does not block funds.
4. **Loan restructuring / rescheduling** â€” Fineract has restructuring endpoint. AIMSCAMS has RestructuringManagementPage but backend integration unclear.
5. **Write-off & recovery** â€” Fineract has write-off with recovery tracking. AIMSCAMS has WriteOffRecoveryPage.
6. **Interest accrual automation** â€” Fineract has automated accrual. AIMSCAMS has manual accrual settings.
7. **Holiday exclusion on arrears** â€” setting exists but logic unverified.
8. **Charges waiver/reversal** â€” Fineract supports charge waiver and reversal with controls. AIMSCAMS only adds charges.
9. **Document versioning / replacement** â€” Fineract has document versions and replacement. AIMSCAMS has basic upload.

### Medium priority
10. **Client family / identifiers / addresses** â€” Fineract has rich client profile. AIMSCAMS has KYC docs but thinner profile.
11. **Savings interest posting** â€” automated interest. AIMSCAMS manual.
12. **Dormancy handling** â€” Fineract. AIMSCAMS not implemented.
13. **Standing instructions auto-execution** â€” Fineract has standing instruction engine. AIMSCAMS shows empty state.
14. **Provisioning engine** â€” Fineract has provisioning rules. AIMSCAMS has workspace but logic unclear.
15. **COB batch framework** â€” Fineract has partitioned batch jobs. AIMSCAMS has SchedulerAdminPage.

### Low priority
16. **Shares / dividends** â€” Fineract has share accounts. AIMSCAMS has SharesDepositDialog only.
17. **Fund management** â€” Fineract has funds. AIMSCAMS not visible.
18. **Multi-currency** â€” Fineract supports multiple currencies. AIMSCAMS is TZS-only (appropriate for Tanzania).
19. **Audit trail depth** â€” Fineract has full entity change tracking. AIMSCAMS thinner.

---

## 4. Gaps: AIMSCAMS has, Fineract lacks (in this fork's context)

1. **Tanzania regulatory reports** (MSP01-MSP11, TCDC/BoT returns) â€” Fineract is generic; AIMSCAMS is Tanzania-specific.
2. **Universal document viewer** â€” Fineract has no built-in viewer (external Mifos). AIMSCAMS has a rich PDF/Word/Excel/CSV/image viewer with print/save.
3. **Modern React UI** â€” Fineract is API-only + separate Mifos X. AIMSCAMS is full-stack with a polished UI.
4. **Role/branch-scoped data isolation** â€” AIMSCAMS has strong branch-level scoping in every query. Fineract has office scoping but less granular in this fork.
5. **Loan application wizard** â€” AIMSCAMS has an 8-step wizard with documents, guarantors, collateral. Fineract has application but UI is separate.

---

## 5. Recommendations (next steps)

### Immediate (high value, low risk)
1. **Implement repayment allocation rules** on the backend (principal â†’ interest â†’ charges â†’ penalties â†’ overpayment) and expose a dedicated `/repayments` endpoint. Currently derived in frontend.
2. **Implement guarantor fund blocking** â€” when a guarantor is added, block funds in the guarantor's savings account and reflect in available balance.
3. **Implement charge waiver/reversal** endpoints with controls.
4. **Add schedule revision tracking** â€” preserve original schedule, create revised schedule on restructuring.

### Medium term
5. **Implement interest accrual automation** (scheduled job) instead of manual.
6. **Implement charge due-date calculation** by payment mode (currently N/A).
7. **Add client family/identifiers/addresses** to client profile.
8. **Implement savings interest posting** and dormancy.

### Long term
9. **Shares/dividends module** if needed.
10. **Multi-currency** (only if expanding beyond Tanzania).

---

## 6. Audit table (screens using label/value tables)

Already documented in the previous report. Summary: 11 screens use label/value tables. 4 converted to shared `DetailSections` (document viewer, Savings, Branch, TransactionAction, ResourceWorkspace, Products, AccountSettings). 2 remaining (Policies, ReconciliationReport) are complex.

---

## 7. Blockers / approval needed
- Push the branch (26 commits ahead of origin).
- Convert remaining 2 screens (Policies, ReconciliationReport).
- Implement the high-priority backend gaps (repayment allocation, guarantor fund blocking, charge waiver/reversal, schedule revisions).

---

*This comparison is based on the Fineract README and module list. For deeper entity-level comparison, clone the Fineract repo locally and inspect `fineract-loan`, `fineract-savings`, `fineract-accounting` modules.*
---

## 8. Deep logic comparison (from Fineract source: Loan.java)

Based on reading `fineract-loan/.../loanaccount/domain/Loan.java` (1,918 lines).

### 8.1 Loan lifecycle status

| Fineract | AIMSCAMS | Notes |
|---|---|---|
| SUBMITTED_AND_PENDING_APPROVAL | NEW | Different naming |
| APPROVED | APPROVED | Match |
| ACTIVE (disbursed) | ACTIVE / DISBURSED | AIMSCAMS conflates |
| CLOSED_OBLIGATIONS_MET | CLOSED | Match-ish |
| CLOSED_WRITTEN_OFF | WRITTEN_OFF | Match |
| WITHDRAWN_BY_CLIENT / REJECTED | REJECTED | Match |

**Gap:** AIMSCAMS uses "NEW" for undisbursed approved loans; Fineract distinguishes "Approved" from "Active (disbursed)". AIMSCAMS should add a DISBURSED status separate from ACTIVE.

### 8.2 Disbursement

- Fineract: distinguishes expected vs actual disbursement date; supports multi-tranche disbursement (`LoanDisbursementDetails` list); undisbursed loans are NOT overdue (`isDisbursementMissed` checks expected dates).
- AIMSCAMS: has `DisbursedPrincipalMinorUnits`, `InstallmentStartDate`, `EnableMultipleDisbursements` flag but no tranche tracking table.

**Gap:** No tranche disbursement support; no `LoanDisbursementDetails` entity.

### 8.3 Transaction processing strategy

- Fineract: pluggable `LoanRepaymentScheduleTransactionProcessor` (e.g., "mifos-standard", "heavensfamily", "creocore"). Different allocation priorities.
- AIMSCAMS: `RepaymentStrategy` field ("Charges, Interest and Principal") but allocation logic is in frontend (derived from transactions).

**Gap:** No backend allocation engine; allocation is computed in the frontend Repayments tab.

### 8.4 Interest recalculation

- Fineract: `LoanInterestRecalculationDetails` entity, recalculation on prepayment, `interestRecalculatedOn` date.
- AIMSCAMS: `RecalculateInterestOnRepayment` flag exists but no recalculation engine.

**Gap:** No interest recalculation on prepayment.

### 8.5 Charges

- Fineract: charges can be "due at disbursement" vs "due on repayment"; `isDueAtDisbursement()` filter; `updateLoanSummaryForUndoWaiveCharge`; charge waiver tracking in summary.
- AIMSCAMS: charges copied from product at account creation; no waiver/reversal, no due-at-disbursement separation.

**Gap:** No charge waiver/reversal; no charge settlement tracking (AmountPaid, DueDate, Status).

### 8.6 Write-off & recovery

- Fineract: `totalOverpaid`, `writtenOffOnDate`, `recoveredAfterWriteOff`, `totalRecovered`; `findWriteOffTransaction()`.
- AIMSCAMS: `WrittenOffPrincipalMinorUnits`, `RecoveredAfterWriteOffMinorUnits` exist; recovery notices tracked.

**Gap:** Partial — recovery tracking exists but write-off posting logic unclear.

### 8.7 Collateral

- Fineract: `LoanCollateralManagement` with quantity, release, client collateral; `mergeLoanCollateral` for amendments.
- AIMSCAMS: collateral on loan application only.

**Gap:** No collateral management on the loan account; no release/amendment.

### 8.8 Loan officer assignment history

- Fineract: `LoanOfficerAssignmentHistory` list, `removeLoanOfficer`, `findLatestIncompleteHistoryRecord`.
- AIMSCAMS: `loanOfficerName` string only.

**Gap:** No officer change history.

### 8.9 Standing instructions

- Fineract: `createStandingInstructionAtDisbursement` flag; standing instruction creation at disbursement.
- AIMSCAMS: AutoDebitPage exists but not linked to loan disbursement.

**Gap:** Standing instructions not auto-created on disbursement.

### 8.10 Accounting integration

- Fineract: `updateSummaryWithTotalFeeChargesDueAtDisbursement`, `getTotalPrincipalOutstandingUntil`, `getTotalInterestOutstandingOnLoan`, journal entries per transaction.
- AIMSCAMS: `TransactionPostingService` posts journals; `LoanLedgerReconciliationView` exists.

**Gap:** Good parity on posting; reconciliation view exists but not all ratios.

### 8.11 Status helper methods

Fineract has 20+ status predicates (isDisbursed, isClosed, isCancelled, isOpen, isApproved, etc.). AIMSCAMS has fewer status checks in the frontend. Backend status transitions are not fully enforced.

---

## 9. Summary of logic differences

| Logic area | Fineract | AIMSCAMS | Severity |
|---|---|---|---|
| Status model | 8+ distinct statuses | 6 statuses (NEW, APPROVED, ACTIVE, DELINQUENT, CLOSED, WRITTEN_OFF) | Medium |
| Disbursement | Multi-tranche, expected/actual | Single, principal minor units | Medium |
| Repayment allocation | Backend engine, pluggable strategy | Frontend-derived | High |
| Interest recalculation | Full engine on prepayment | Flag only | High |
| Charges | Due-at-disbursement, waiver, reversal, settlement tracking | Copied from product, add only | High |
| Guarantors | Fund blocking, consent, eligibility, amendment, release | Add + list | High |
| Collateral | Management with release/amendment | Application-level only | Medium |
| Officer history | Tracked changes | Name only | Low |
| Standing instructions | Auto-create at disbursement | Separate page, not linked | Medium |
| Schedule revisions | Original + revised preserved | Single schedule | Medium |
| Write-off/recovery | Full tracking with overpaid recovery | Partial | Medium |
| Accounting | Full reconciliation, period close | Good parity | Low |

---

## 10. Recommended implementation order (by impact)

1. ~~Repayment allocation engine~~ — **DONE** (already implemented in LoanScheduleCalculator; validated during posting)
2. **Guarantor fund blocking** (High) — extend GuarantorExposureService
3. **Charge waiver/reversal** (High) — endpoints + UI buttons
4. **Schedule revisions** (Medium) — new table + regeneration
5. **Interest recalculation** (High) — engine + endpoint
6. **Disbursement tranches** (Medium) — new entity + endpoint
7. **Collateral management** (Medium) — move to loan account level
8. **Officer assignment history** (Low) — new table
9. **Standing instruction linkage** (Medium) — link to disbursement
10. **Write-off recovery posting** (Medium) — complete the flow

---

## 11. Detailed implementation status audit (AIMSCAMS vs Fineract logic)

Each area classified as: **Strong** (implemented and tested), **Partial** (exists but incomplete), **Weak** (scaffold only), **Missing**.

### 1. Status model
- **AIMSCAMS:** 6 statuses (NEW, APPROVED, ACTIVE, DELINQUENT, CLOSED, WRITTEN_OFF). Backend has LoanAccount.Status string. LoanApplication has status/stage. No enforced state machine in backend (transitions not validated).
- **Fineract:** 8+ statuses with explicit transition rules (SUBMITTED?APPROVED?ACTIVE?CLOSED_OBLIGATIONS_MET/CLOSED_WRITTEN_OFF, REJECTED, WITHDRAWN).
- **Status:** Partial — statuses exist but transitions are not enforced at backend.

### 2. Disbursement
- **AIMSCAMS:** `TransactionPostingService.ValidateLoanPostingAsync` + `ApplyLoanPostingAsync` handles disbursement; increases disbursed principal, updates balance/status, persists schedule rows, records audit event. `EnableMultipleDisbursements` flag exists but multi-tranche rejected. `LoanDisbursementDetails` entity NOT present.
- **Fineract:** Multi-tranche disbursement with `LoanDisbursementDetails` list; expected vs actual dates; undisbursed loans not overdue.
- **Status:** Partial — single disbursement works; multi-tranche missing.

### 3. Repayment allocation
- **AIMSCAMS:** `LoanPostingInput` carries Principal/Interest/Charges/Penalties/ManagementFee minor units. `TransactionPostingService` posts these. Repayments tab derives components from transactions. Allocation logic is in the posting service (not a separate allocator).
- **Fineract:** Pluggable `LoanRepaymentScheduleTransactionProcessor` with multiple strategies (mifos-standard, heavensfamily, creocore); allocation priority configurable.
- **Status:** Partial — allocation components exist and are posted, but no pluggable strategy; priority is fixed in code. No dedicated repayment allocation endpoint (uses generic transaction posting).

### 4. Interest recalculation
- **AIMSCAMS:** `RecalculateInterestOnRepayment` flag on LoanAccount; `InterestAccrualAutomation` service exists (automated accrual with run tracking, per-loan outcomes, fail-closed on bad config). `LoanScheduleCalculator` handles schedule math.
- **Fineract:** `LoanInterestRecalculationDetails` entity; recalculation on prepayment with `interestRecalculatedOn` date; multiple recalculation strategies.
- **Status:** Partial — automated accrual exists and is strong; recalculation on prepayment is flag-only (no engine).

### 5. Charges
- **AIMSCAMS:** `LoanAccountCharge` copied from product at account creation. `ChargeService` manages product charges (CRUD). Loan-account charge add endpoint exists. Frontend: Charges tab with Add Charge modal.
- **Fineract:** Charges due-at-disbursement vs due-on-repayment; charge waiver/reversal with posting; charge settlement tracking (amount paid, due date, status); duplicate prevention.
- **Status:** Weak — charges are copied at creation; no waiver, reversal, settlement tracking, or due-date calculation by payment mode. Add charge endpoint appends but doesn't post.

### 6. Guarantors
- **AIMSCAMS:** `LoanGuarantor` entity; `GuarantorExposureService` with List/Add/Aggregate. Frontend: Add guarantor modal (client ID + amount), list with name resolution. Guarantor exposure report exists.
- **Fineract:** Add/amend/release/enforce; blocked funds in savings accounts; consent tracking; eligibility checks; available guarantee capacity.
- **Status:** Weak — guarantors recorded but no fund blocking, consent, eligibility, amendment, or release. No sync with savings account balances.

### 7. Collateral
- **AIMSCAMS:** `LoanApplicationGuarantorCollateral` entity on loan application; collateral document upload. Collateral on loan account: only policy fields (collateralType, collateralRatio).
- **Fineract:** `LoanCollateralManagement` with quantity, release, client collateral, merge/amend.
- **Status:** Weak — collateral tracked at application level only; no management on loan account, no release/amendment.

### 8. Officer history
- **AIMSCAMS:** `LoanOfficerName` string on LoanAccount. No history table.
- **Fineract:** `LoanOfficerAssignmentHistory` list with start/end dates, `removeLoanOfficer`, `findLatestIncompleteHistoryRecord`.
- **Status:** Missing — no officer change tracking.

### 9. Standing instructions
- **AIMSCAMS:** `AutoDebitPage` exists. `StandingInstructions` field on Client profile (text). Loan detail shows "No standing instructions are recorded."
- **Fineract:** `createStandingInstructionAtDisbursement` flag; auto-creation at disbursement; standing instruction engine.
- **Status:** Weak — UI exists but no backend engine or linkage to disbursement.

### 10. Schedule revisions
- **AIMSCAMS:** `LoanScheduleInstallment` with `Version` (uint) field. No revision table. Single schedule per loan.
- **Fineract:** Preserves original + revised schedules; `rescheduleloan` module.
- **Status:** Weak — Version field exists but no revision history or regeneration on restructuring.

### 11. Write-off & recovery
- **AIMSCAMS:** `WriteOffRecoveryPage`, `LoanRecoveryNotice` entity, recovery notices GET/POST endpoints, `WrittenOffPrincipalMinorUnits`, `RecoveredAfterWriteOffMinorUnits` on LoanAccount. `ArrearsClassificationSchedulerHostedService` exists.
- **Fineract:** Full write-off with recovery tracking, `totalOverpaid`, `totalRecovered`, `findWriteOffTransaction`.
- **Status:** Partial — recovery notices and write-off fields exist; posting logic and recovery allocation unclear.

### 12. Accounting
- **AIMSCAMS:** `TransactionPostingService` posts journals with maker-checker; `LoanLedgerReconciliationView` exists; trial balance, GL book, reconciliation reports.
- **Fineract:** Full COA, journal entries, period close, reconciliation.
- **Status:** Strong — good parity on posting and reconciliation.

### 13. Status model / transitions
- **AIMSCAMS:** 6 statuses, no enforced transitions in backend.
- **Fineract:** 8+ statuses with explicit transition guards.
- **Status:** Weak — statuses exist but transitions not enforced.

### 14. Disbursement
- **AIMSCAMS:** Single disbursement via transaction posting; `EnableMultipleDisbursements` flag (rejected).
- **Fineract:** Multi-tranche with expected/actual dates.
- **Status:** Partial — single disbursement works; multi-tranche missing.

---

## 12. Implementation status summary

| # | Area | Status | Effort to close |
|---|---|---|---|
| 1 | Status model & transitions | **Strong** (LoanStatus enum + LoanStatusTransitionValidator + endpoint, Phase 1.1 done) | Low |
| 2 | Disbursement (multi-tranche) | Partial | Medium |
| 3 | Repayment allocation engine | **Strong** (LoanScheduleCalculator.AllocateRepayment + strategy string; validated during posting) | Low |
| 4 | Interest recalculation | Partial (accrual strong, recalc missing) | High |
| 5 | Charges (waiver/reversal/settlement) | Weak | Medium |
| 6 | Guarantors (fund blocking/consent/eligibility) | Weak | High |
| 7 | Collateral management | Weak | Medium |
| 8 | Officer assignment history | Missing | Low |
| 9 | Standing instructions | Weak | Medium |
| 10 | Schedule revisions | Weak | Medium |
| 11 | Write-off & recovery posting | Partial | Medium |
| 12 | Accounting | Strong | Low |
| 13 | Multi-currency | Missing (TZS only) | N/A (by design) |

---

## 13. Recommended implementation plan (revised)

Based on the audit, the 10-item order is refined:

### Phase 1 — High impact, backend-focused (weeks 1-3)
1. **Repayment allocation strategy** — make the existing allocation pluggable (mifos-standard default), add strategy selector to loan product, enforce in backend. Currently allocation components exist but strategy is fixed.
2. **Guarantor fund blocking** — extend `GuarantorExposureService.AddAsync` to block funds in guarantor's savings account; add `BlockedAmount` to SavingsAccount; add release on loan closure.
3. **Charge waiver/reversal** — add `ChargeStatus` field to `LoanAccountCharge`; add waive/reverse endpoints; post corrective journals; add UI buttons.
4. **Interest recalculation engine** — implement recalculation on prepayment using `LoanScheduleCalculator`; trigger when `RecalculateInterestOnRepayment` is true.

### Phase 2 — Medium impact (weeks 4-6)
5. **Schedule revisions** — add `LoanScheduleRevision` table; preserve original on restructuring; show revision selector in Schedule tab.
6. **Status transitions** — add state machine validation in `LoanAccountService`; enforce at backend.
7. **Disbursement tranches** — add `LoanDisbursementDetail` entity; support multi-tranche; update schedule on tranche.
8. **Collateral management** — move collateral to loan account level; add release/amendment.

### Phase 3 — Lower impact (weeks 7-8)
9. **Standing instructions** — link to disbursement; auto-create; execution engine.
10. **Officer assignment history** — add table + endpoint.
11. **Write-off recovery posting** — complete the posting flow.
12. **Charge settlement tracking** — add AmountPaid, DueDate, Status to LoanAccountCharge.

### Phase 4 — Polish
13. Convert remaining UI screens (PoliciesPage, ReconciliationReportPage) to shared component.
14. Full regression test suite.


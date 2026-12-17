# Accrual Posting Acceptance

**Date:** 2026-12-05
**Scope:** Loan interest accrual computation, manual accrual journal posting, automated accrual run, automated scheduler, and the ledger-configuration gate carried from Phase 3.

---

## 1. Decision-record verification

Prior reports refer to "OD-014". A direct read of `owner-decisions.md` shows recorded decisions **OD-001 through OD-008 only**; there is no OD-014 entry. The operative decisions for accrual are:

| Decision | Requirement |
|---|---|
| OD-002 | The existing COA is authoritative; preserve it and do not replace it with an invented chart. |
| OD-003 | Product configuration is authoritative; block an operation and explain the missing configuration rather than applying a silent default. |
| OD-006 | Use existing approved COA ledgers selected per transaction instead of adding mandatory product-level ledger mappings. |
| OD-007 | The broad approval does not invent absent journal mappings; capture the required value before enabling the affected operation. |
| Implementation gate | Financial posting proceeds only with existing approved evidence and persisted configuration; missing ledger identity is a technical verification gap, not permission to use a generic default. |
| Owner clarification (2026-12-04) | Manual accrual posting follows the saved product rule and existing ledger mappings with maker-checker controls; automated accrual scheduling remains technical work. |

**Conclusion:** the "OD-014" label in earlier documents should be read as shorthand for the per-transaction ledger-selection rule (OD-002/OD-006) plus the no-invented-mapping rule (OD-007). No new decision is required, and no ledger mapping may be invented.

---

## 2. What actually exists

### 2.1 Manual accrual posting (authorized transaction path)

`TransactionPostingService.ValidateInterestAccrualAsync` accepts a loan transaction with `LoanOperation = ACCRUE_INTEREST` when:

1. The loan is open and the event date is valid.
2. The requested accrual equals newly due, unpaid scheduled interest after existing accrued and suspended balances.
3. The transaction contains a debit line with component `InterestReceivable` for the expected amount.
4. The transaction contains a credit line with component `Interest` for the expected amount.

The transaction then follows the normal maker-submit, different-checker-approve, balanced-journal, branch-scope, and audit path. The operator selects the approved ledgers per transaction, which is exactly what OD-006 permits.

### 2.2 Chart of accounts available in the development database

A read-only query found approved, active ledgers that could serve this purpose if Finance selects them:

| Code | Name | Group type |
|---|---|---|
| 1505 | Interest Receivable | Asset |
| 4001 | Interest Income on Asset Loan | Income |
| 4002 | Interest Income on Emergency Loan | Income |
| 4003 | Interest Income on Housing Loan | Income |
| 4004 | Interest Income on Business Loan | Income |
| 4005 | Interest Income on Staff Loan | Income |

**These were observed, not selected.** No code path uses them as automatic defaults. Doing so would be an invented mapping, which OD-007 forbids.

### 2.3 Automated accrual run (`AutomatedInterestAccrualService`)

For each `ACTIVE` or `DELINQUENT` loan the service:

1. Skips loans with `NonAccrualSince` set.
2. Skips loans whose `AccrualInterestCalculationTerm` is not `On Due Date`.
3. Sums scheduled unpaid interest for installments due on or before the as-of date.
4. Computes `expected = scheduledUnpaid − accrued − suspended` and skips when non-positive.
5. Adds `expected` to `LoanAccount.AccruedInterestMinorUnits` inside a database transaction.
6. Records an `InterestAccrualJobRun` with counts, status, trigger source, and timestamp.

It deliberately does **not** create a journal. The source comment states that ledger selection is per transaction per the owner decision, so the accrual balance is updated and the run is recorded for controlled posting.

**Consequence:** after an automated run the loan subledger carries accrued interest that the GL does not. Until an operator posts the matching `ACCRUE_INTEREST` transaction with approved ledgers, loan-accrual reconciliation will show a variance. This is a deliberate fail-closed choice on the GL side, but it is not a complete financial control.

### 2.4 Automated scheduler (`InterestAccrualSchedulerHostedService`)

- Disabled by default: `InterestAccrual:Enabled` defaults to `false`; the API logs "Automated interest accrual scheduler is disabled by configuration."
- When enabled, the loop logs a tick every `IntervalHours` (default 24) and does nothing else. It does not call `AutomatedInterestAccrualService`.
- The manual/API trigger (`POST /api/accounting/interest-accrual/run`) remains authoritative.

**Consequence:** "automated accrual scheduling" is a stub, not a working scheduled job. This corrects the Phase 3/cross-module claim that automated accrual was fully verified.

---

## 3. Test coverage in this phase

| Item | Status | Evidence |
|---|---|---|
| Accrual run + history endpoint | Verified | `TrackAReconciliationTests.InterestAccrual_RunAndHistory` returns HTTP 200 for run and history. |
| Schedule accrual/rounding behavior | Verified | `LoanScheduleCalculatorTests`: monthly rounding once, accrual dates, unsupported settings rejection. |
| Automated run does not post a journal | Verified by source inspection | Explicit comment and absence of journal writes in `InterestAccrualAutomation.cs`. |
| Manual `ACCRUE_INTEREST` HTTP posting | **Not covered by a dedicated test** | No `ACCRUE_INTEREST` HTTP test exists in `backend.tests`. Validation logic exists but is not proven end-to-end. |
| Scheduler execution | **Not a working job** | Only a logging tick. |

---

## 4. Acceptance verdict

| Path | Verdict |
|---|---|
| Manual accrual posting with operator-selected approved ledgers | **Accepted for the controlled pilot**, subject to adding the missing end-to-end test (ACC-02). |
| Automated accrual balance update | **Accepted only as a servicing computation**, with the explicit caveat that it is unposted to the GL and must be reconciled before statements. |
| Automated accrual GL journal posting | **Not accepted.** Blocked by the absence of an approved automatic ledger selection. |
| Automated accrual scheduler | **Not accepted.** It is a logging stub. |

---

## 5. Blockers and exact closure conditions

| ID | Blocker | Owner | Severity | Exact closure condition |
|---|---|---|---|---|
| ACC-01 | No approved automatic accrual ledger selection | Finance | High | Finance either (a) approves a default accrual debit/credit ledger per product (persisted in product configuration), or (b) approves a rule that each automated accrual creates a draft transaction for an operator to complete; the chosen option is implemented and tested with a balanced journal. |
| ACC-02 | Manual accrual posting lacks an end-to-end test | QA | Low | Add an HTTP integration test for a scheduled loan: post a balanced `ACCRUE_INTEREST` with `InterestReceivable` debit and `Interest` credit, assert the journal balances, `AccruedInterestMinorUnits` increases by the same amount, audit is written, and loan-accrual reconciliation shows zero variance. |
| ACC-03 | Scheduler does not execute accrual | Development | Medium | Implement per-institution iteration, least-privilege identity, idempotent daily run, run-status alerting, and prove two consecutive runs do not double-accrue. Enable only after P4-01 (ACC-01). |
| ACC-04 | Unposted automated accrual can diverge from GL | Finance + Development | High | Either post the GL journal in the same unit of work as the accrual, or block the automated run until P4-01 (ACC-01) is resolved; in all cases expose the unposted accrual balance in reconciliation and require sign-off before statements. |
| ACC-05 | Dangling "OD-014" reference in prior reports | Documentation | Low | Replace remaining "OD-014" references with OD-002/OD-003/OD-006/OD-007; this document uses the corrected identifiers, and legacy reports that still cite OD-014 remain in scope for cleanup. |

> ACC-02 severity is aligned to canonical P4-09 (`Low`) in `PRODUCTION_DEPLOYMENT_READINESS.md`. The earlier local estimate of `Medium` is superseded so that the two documents do not assign conflicting severity to the same blocker.

## 6. Relationship to production readiness blockers

`PRODUCTION_DEPLOYMENT_READINESS.md` is the authoritative source for production blocker IDs, severity, and blocking stage. This section maps each local `ACC-*` finding to its canonical `P4-*` blocker. Stage values are **pilot entry**, **pilot exit**, or **unrestricted production**.

| Local finding | Canonical blocker | Description | Canonical severity | Blocks | Closure condition |
|---|---|---|---|---|---|
| ACC-01 | P4-01 | No approved automatic accrual ledger selection, so automated accrual cannot post a journal. | High | Unrestricted production | Finance approves per-product accrual debit/credit ledgers, or an approved draft-transaction flow; the implementation then posts a balanced journal in the same unit of work as the accrual; a test proves the journal balances and subsidiary/GL reconciliation is zero. |
| ACC-02 | P4-09 | Manual accrual posting has no end-to-end HTTP test. | Low | Pilot exit | Add an HTTP integration test for a scheduled loan that posts a balanced `ACCRUE_INTEREST` (`InterestReceivable` debit, `Interest` credit), asserts the journal balances, `AccruedInterestMinorUnits` increases by the same amount, an audit event is written, and loan-accrual reconciliation shows zero variance. |
| ACC-03 | P4-02 | The scheduler does not execute accrual; it logs a tick only. | Medium | Unrestricted production | Implement per-institution iteration, a least-privilege service identity, an idempotent daily run, run-status alerting, and a test proving two consecutive runs do not double-accrue; enable only after P4-01 closes. |
| ACC-04 | P4-01 | Unposted automated accrual can diverge from the GL. | High | Unrestricted production | Either post the GL journal in the same unit of work as the accrual, or block the automated run until P4-01 closes; in all cases expose the unposted accrual balance in reconciliation and require sign-off before statements. |
| ACC-05 | Governance correction (no `P4-*` ID) | Dangling "OD-014" reference in prior reports. | Low (documentation) | Not a production blocker | Replace remaining "OD-014" references with OD-002/OD-003/OD-006/OD-007; this document uses the corrected identifiers, and legacy reports that still cite OD-014 remain in scope for cleanup. |

### 6.1 Accepted scope statements

- **Manual accrual posting is the currently accepted pilot path**, subject to successful end-to-end verification under ACC-02/P4-09.
- **Automated accrual balance updates do not constitute GL posting.** The automated run changes the loan subledger only.
- **The automated scheduler is not accepted as an operational accrual scheduler.** It is a logging stub.
- **The scheduler must remain disabled.** Keep `InterestAccrual:Enabled=false` throughout the pilot.
- **No unposted automated accrual amount may be represented as fully accounted-for interest revenue.** Any GL/subledger variance must be reconciled and explained before statements or reports are issued.

---

## 7. Recommended operating rule until ACC-01/ACC-04 close

1. Keep `InterestAccrual:Enabled=false`.
2. Use the manual `ACCRUE_INTEREST` transaction path with Finance-approved ledgers.
3. Do not produce interest-income or receivable figures from automated accruals without a posted journal.
4. Run loan-accrual reconciliation and explain any subsidiary/GL variance before month-end close.


## Source status correction (2026-12-13)

The implementation in the tracked checkout has advanced since this acceptance report was written. The statements above that the scheduler only logs a tick, and that no end-to-end manual accrual scenario exists, are historical and no longer describe current source:

- `InterestAccrualSchedulerHostedService` now executes a scheduled institution pass, uses a PostgreSQL advisory lock, catches up missed runs, retries failures and records per-run history. It remains off by default and runs only for institutions with enabled posting settings.
- `AutomatedInterestAccrualService` now validates institution-configured debit/credit ledgers and service identity, then atomically posts the scheduled accrual transaction, balanced journal, ledger balances and loan accrued-interest balance. Duplicate source references prevent re-posting the same loan/date.
- The existing isolated `Synthetic_weekly_loan_can_be_disbursed_quoted_and_repaid_end_to_end` integration test includes manual `ACCRUE_INTEREST` creation, submission, separate-checker approval and reconciliation. The 2026-12-13 Phase 3 focused run passed 62 tests across accrual workflow, schedule calculation, saved-product schedule regressions and that end-to-end path.
- A newly covered effective-date guard blocks automated accrual when the requested as-of date is earlier than `AccrualPostingSettings.EffectiveFrom`; it records a blocked run and changes no balances or journals.
- These are source and isolated-test findings only. The development API and database were not available for this pass, so actual settings, applied migration history, live journal/subledger agreement and scheduler process state remain unverified. The scheduler must stay disabled until the approved runtime configuration is verified.

The original findings ACC-01 through ACC-04 should therefore be re-evaluated against current deployed code and settings before being treated as open or closed operationally; this correction does not assert that the current local database has the settings or migrations applied.

## 8. Current implementation and development-runtime evidence (2026-12-13)

This section supersedes earlier source-status statements in this document where they conflict with the current tracked code and runtime inspection.

### 8.1 Current source behavior

- `AutomatedInterestAccrualService` validates the institution's saved settings, including effective date, currency, active asset/income ledgers, and the service actor. Missing or invalid settings block the run without changing loan or ledger balances.
- For each eligible loan, accrual posting creates the posted financial transaction, balanced journal entry and lines, updates the loan accrued-interest subledger and ledger balances, and records an audit event within the per-loan database transaction. A deterministic source reference prevents duplicate posting for the same loan and as-of date.
- `InterestAccrualSchedulerHostedService` implements local-time daily scheduling, missed-run catch-up, per-institution PostgreSQL advisory locking, retry behavior, and run history. It remains disabled by default and requires both scheduler configuration and enabled institution posting settings.
- Manual `ACCRUE_INTEREST` transactions continue through the normal maker-checker transaction flow with operator-selected approved ledgers. The accounting settings UI is implemented in `src/settings/AccrualSettingsPage.tsx`.
- Focused service and schedule tests exist in `AccrualWorkflowTests`, `LoanScheduleCalculatorTests`, and `LoanProductScheduleRegressionTests`. The synthetic end-to-end test is isolated test evidence and is not evidence of live institution postings.

### 8.2 Read-only runtime verification

- The running API returned healthy on port 5042 and the frontend returned HTTP 200 on port 5174.
- The API process's own active database configuration and PostgreSQL connection identified `aimscams_enterprise_dev` on PostgreSQL port 55441.
- The database has applied `20261205164823_AddAccrualPostingSettings`, `20261210123850_RestoreLoanServicingSchema`, and `20261211132510_PersistRepaymentSuspendedInterestAllocation`.
- Five active loan products are saved. Each uses fixed reducing-balance equal installments, a 3.5 monthly interest rate, and `On Due Date` accrual. Business Loan uses weekly tenure; the other four use monthly tenure. `RecalculateInterestOnRepayment` is false on all five products, so repayment recalculation remains correctly off unless a saved product setting is changed.
- The development COA contains active ledger 1505 Interest Receivable and product-specific income ledgers 4001 through 4005.
- The live database currently has zero `AccrualPostingSettings`, zero loan accounts, zero persisted schedule installments, and zero accrual runs. The scheduler's effective `Enabled` value is false because no enabling override is configured and its source default is false.
- The authenticated dashboard shows zero members and TZS 0 outstanding loan principal. The /settings/accrual page loads and shows no debit ledger, credit ledger, service actor, or effective date; Enabled is false and run history is empty. No Loan Details schedule can be opened because the database has no loan accounts.

### 8.3 Current gate

The Phase 3 calculation, schedule, persistence, accrual, idempotency, and scheduler implementation is present in source. The development database has the servicing migrations and real saved product terms. The operational gate remains open because there is no persisted accrual configuration or loan schedule to exercise. The signed-in dashboard and accrual settings UI are now verified. No synthetic business data or configuration was created, and no database records were changed.

The existing accepted ledger policy requires actual approved selections; the product-specific income ledgers observed above are not interchangeable defaults. Do not enable scheduler posting until the institution's accrual posting configuration is saved through the settings flow and an existing loan can be verified end to end.

# Accrual Engine Implementation Report

**Date:** 2026-12-05
**Phase:** 5
**Repository:** `C:\Users\atili\aimscams-enterprise`
**Environment:** Development only (PostgreSQL 17 on `127.0.0.1:55440`)

## 1. Scope and blocker mapping

| Local ID | Canonical blocker | Description | Status |
|---|---|---|---|
| ACC-01 | P4-01 | Manual accrual HTTP end-to-end | Implemented and tested |
| ACC-02 | P4-09 | Automated accrual GL posting | Implemented and tested (mechanism); awaiting Finance-approved institution configuration before non-blocked runs |
| ACC-03 | P4-02 | Real operational scheduler | Implemented and tested (disabled by default) |
| ACC-04 | P4-01 | Manual + automated accrual together | Implemented and tested |
| ACC-05 | (governance) | Documentation/governance correction only | Completed in Phase 4 |

## 2. Manual accrual (P4-01)

Path: `TransactionPostingService.CreateAsync` -> `SubmitAsync` -> `ApproveAsync` with `Type = "Loan Interest Accrual"`, `LoanOperation = "ACCRUE_INTEREST"`.

- Auth: `transactions.create` to draft, `transactions.approve` to post. Unauthorized and cross-branch attempts are rejected and audited.
- Eligibility enforced in `ValidateInterestAccrualAsync`: open loan (ACTIVE/DELINQUENT), valid accrual date, positive interest amount, no other components, `AccrualInterestCalculationTerm == "On Due Date"`, and a linked approved loan application.
- `ApplyLoanPostingAsync` (`ACCRUE_INTEREST`) increments `LoanAccount.AccruedInterestMinorUnits` and writes a balanced journal (debit `InterestReceivable`, credit `Interest`).
- Idempotency: unique indexes on `(InstitutionId, SourceReference)` and `(InstitutionId, IdempotencyKey)`; conflicting reuse returns 409.
- Reversal inherits `SavingsAccountId`/loan linkage so the subledger is not silently orphaned (existing reversal path).

Evidence: `backend.tests/TransactionEndpointTests.cs` (existing `ACCRUE_INTEREST` maker/checker tests) and `backend.accrual.integration` scenario `VerifyManualAccrualAsync` (real PostgreSQL): posted transaction, balanced two-line journal, accrued subledger = 50,000, two ledger balances netting to zero, reconciliation variance 0, approval audit event present.

## 3. Automated accrual (P4-09)

New service: `AutomatedInterestAccrualService` (`backend/Accounting/InterestAccrualAutomation.cs`).

- Institution-level configuration entity `AccrualPostingSettings` (`backend/Accounting/AccrualPostingSettings.cs`) holds Finance-selected debit ledger (must be active Asset group), credit ledger (must be active Income group), a dedicated system actor user, currency, enable flag, effective date, audit trail. No product-level mapping and no invented account numbers (OD-006).
- `ValidateConfigurationAsync` fails closed with a `BlockedConfiguration` run status when configuration is absent, disabled, incomplete, references inactive/wrong-type ledgers, or references a non-existent actor. No subledger or ledger value changes in that case.
- Per eligible loan: computes newly-due unpaid scheduled interest (`scheduledUnpaid - AccruedInterestMinorUnits - SuspendedInterestMinorUnits`); skips non-accrual loans and products not using "On Due Date".
- Idempotency by source reference `AUTO-ACCRUAL-{loanId:N}-{yyyyMMdd}`; a posted duplicate returns `AlreadyPosted` without a second journal; a non-posted duplicate returns `Skipped`.
- Atomicity: per-loan transaction (`BeginTransactionAsync` + commit) writes `FinancialTransaction`, `JournalEntry`, `JournalLine`s, `LedgerBalance` updates, the loan subledger increment, and an `interest-accrual-posted` audit event in one unit of work. Failure rolls back and `RecoverFailedLoanAsync` detaches half-built entities so the next loan starts clean.
- Concurrency: unique indexes reject duplicate source references; a concurrent duplicate save raises `DbUpdateException` caught as `Failed` for that loan, while the other run's posting persists. Verified: one transaction and one journal survive two concurrent runs.
- Run history: `InterestAccrualJobRun` now persists `LoansProcessed/Accrued/Skipped/Failed`, `AccruedMinorUnits`, `Error`, `DetailsJson` (per-loan outcomes) and `TriggerSource` (Manual/Scheduled).

Endpoints (Program.cs):
- `GET/PUT /api/accounting/interest-accrual/settings` (`settings.accounting.view` / `settings.accounting.edit`).
- `POST /api/accounting/interest-accrual/run?asOfDate=...` (`transactions.create`).
- `GET /api/accounting/interest-accrual/history` (`accounting.view`).

Migration: `20261205164823_AddAccrualPostingSettings` (51st migration) adds `AccrualPostingSettings` table and `AccruedMinorUnits`/`DetailsJson` columns to `InterestAccrualJobRuns`. Applied to dev: 51 migrations, 62 tables.

Evidence: `backend.accrual.integration` scenarios `VerifyAutomatedAccrualPostedAsync`, `VerifyAutomatedAccrualIdempotentAsync`, `VerifyAutomatedAccrualFailSafeAsync`, `VerifyAutomatedAccrualConcurrencyAsync` (real PostgreSQL) all pass.

## 4. Scheduler (P4-02)

New `InterestAccrualSchedulerHostedService` (`backend/Accounting/InterestAccrualScheduler.cs`), registered as a hosted service but inert unless configured.

- Configuration (`InterestAccrual` section): `Enabled` (default false), `TimeZoneId` (default Africa/Dar_es_Salaam), `RunAtLocalTime` (HH:mm, default 23:30), `MaxRetries`, `RetryDelaySeconds`, `RunOnStartupIfMissed`.
- `Validate` rejects unsafe configuration (unknown time zone, bad time, retry bounds) and never validates when disabled. Disabled by default, so production accrual cannot start without explicit authorization.
- Scheduling arithmetic `NextRunUtc`/`TimeUntilNextRun` exposed for verification; handles day rollover and skipped local times.
- Per-institution serialized execution via PostgreSQL session advisory lock (non-pooled connection, released on dispose) so a restart or second host cannot double-post; in-memory provider (unit tests) uses a no-op lock.
- Catch-up on restart: if today's scheduled time passed and no completed run exists for an institution, runs it.
- Retry with bounded attempts and delay; logs and records failures for operator review.
- Run history and per-loan details persisted; alerting via structured error logs (`CompletedWithErrors` / `BlockedConfiguration` / failure).

Evidence: `backend.accrual.integration` scenario `VerifySchedulerAdvisoryLockAsync` (real PostgreSQL) and `AccrualWorkflowTests` (11 unit tests covering next-run arithmetic, validation, disabled behaviour).

## 5. Verification summary

- Backend tests: 303 passing (292 baseline + 11 new accrual workflow tests), 0 failures.
- Real PostgreSQL accrual integration harness: 9 scenarios, all pass (manual end-to-end, idempotency, eligibility, unauthorized, automated posted, automated idempotency, fail-safe, concurrency, advisory lock).
- Migration count: 51 applied to dev and restored copy.
- Frontend lint + build: unchanged (255 files, clean).
- Whitespace format: clean on backend and backend.tests.

## 6. Open items

- Automated accrual requires Finance-approved institution-level configuration (ledgers, service identity, currency) before any non-blocked run. Mechanism fails closed otherwise.
- `InterestAccrual:Enabled` must remain false in production until authorized and configured.
- Distributed rate limiting and external VAPT remain open (Track C).

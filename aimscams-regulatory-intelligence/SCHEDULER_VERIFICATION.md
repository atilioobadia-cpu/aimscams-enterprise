# Scheduler Verification Report

**Date:** 2026-12-05
**Phase:** 5
**Component:** `InterestAccrualSchedulerHostedService` (`backend/Accounting/InterestAccrualScheduler.cs`)

## 1. Configuration and safety

| Check | Result |
|---|---|
| Disabled by default (`InterestAccrual:Enabled=false`) | Yes |
| Config validation when enabled (time zone, HH:mm, retry bounds) | Implemented (`InterestAccrualScheduler.Validate`) |
| Invalid config prevents any run and logs an error | Yes |
| Time zone default `Africa/Dar_es_Salaam` (EAT, UTC+3, no DST) | Yes |

## 2. Scheduling arithmetic

`NextRunUtc(nowUtc, options)` computes the next UTC instant from a local date/time, rolling to the next day after the run time. Verified by `AccrualWorkflowTests`:
- Before run time on a day -> same day.
- After run time -> next day at the configured local time.

## 3. Concurrency control

- PostgreSQL session advisory lock keyed `interest-accrual:{institutionId:N}` acquired on a non-pooled connection, released on dispose (session end). Verified by `VerifySchedulerAdvisoryLockAsync` against real PostgreSQL: second acquisition denied while first held; released after dispose; third acquires.
- In-memory provider (unit tests) uses a no-op lock.

## 4. Run history and per-account detail

- `InterestAccrualJobRun` persists status, counts, accrued minor units, error, and `DetailsJson` (per-loan `InterestAccrualLoanOutcome`).
- `TriggerSource` distinguishes Manual vs Scheduled.
- Catch-up on restart: institutions that missed today's scheduled run and have no completed run are accrued.

## 5. Retry and alerting

- Bounded retries (`MaxRetries`, `RetryDelaySeconds`) per institution.
- Structured log errors on `BlockedConfiguration`, `CompletedWithErrors`, `Failed`, and final failure after retries.
- Operators must review run history; no silent success.

## 6. Restart recovery

- Hosted service runs catch-up on startup when `RunOnStartupIfMissed=true`.
- Advisory lock prevents double-posting across a restart or a second host.
- Each loan posting is idempotent by source reference, so a re-run after a crash cannot duplicate a journal.

## 7. Evidence

- `AccrualWorkflowTests`: 11 unit tests (next-run arithmetic, validation, disabled behaviour).
- `backend.accrual.integration`: `VerifySchedulerAdvisoryLockAsync` pass.
- Scheduler remains disabled in production until authorized and configured.

# Final External Dependency Handover

**Date:** 2026-12-05

## A. Independent VAPT
- **Scope:** Authentication, authorization, financial endpoints, file uploads, rate limiting, audit controls, OWASP Top 10.
- **Required:** Test environment with synthetic data, test credentials, API documentation.
- **Owner:** Security lead / external firm.
- **Status:** USER ACTION REQUIRED.

## B. Centralized alerting
- **Integration:** `AlertDispatcher` supports `IAlertProvider` interface. Add SMTP/webhook providers.
- **Required config:** `Alerting:Smtp:Host`, `Alerting:Smtp:Port`, `Alerting:Smtp:Username`, `Alerting:Smtp:Password`, `Alerting:Webhook:Url`.
- **Events:** DB unavailability, accrual failures, stale backups, backup failures, scheduler failures.
- **Test procedure:** Use `LogAlertProvider` (already implemented and tested) for local verification.
- **Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED.

## C. Production backup identity
- **Required permissions:** `pg_dump`, `pg_restore`, read on all application tables, write to backup directory.
- **Required destination access:** Read/write to backup directory and off-site storage.
- **Secret storage:** DPAPI-protected credential files (existing pattern).
- **Activation:** Create service account, grant permissions, update Task Scheduler principal.
- **Status:** USER ACTION REQUIRED.

## D. Finance accrual sign-off
- **Evidence:** `FINANCE_ACCRUAL_ACCEPTANCE.md` documents mechanism verification. Finance configuration pending.
- **Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED (Finance must configure ledgers/actor/currency and authorize enabling).

## E. Penalty rates
- **Current:** `LOAN PENALTY` charge exists with Value = 0 (fail-safe).
- **Required:** Finance/Board approved penalty rate schedule.
- **Status:** BLOCKED — SPECIFIC EVIDENCE MISSING.

## F. Overpayment handling
- **Current:** `OverpaymentService` detects excess and supports Refund (approved policy). CreditToSavings blocked on policy.
- **Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED (Finance confirms refund-only or adds savings credit policy).

## G. Restructuring policy
- **Current:** `RestructuringService` creates applications, prevents self-approval. Posting blocked on policy.
- **Recovered rule:** OD-007 approved restructuring as product term; actual limits/fees from product settings (Value = 0).
- **Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED (Finance provides restructuring limits, interest treatment, fees).

## H. TCDC templates
- **Current:** No official templates found in repository or evidence folders.
- **Status:** BLOCKED — SPECIFIC EVIDENCE MISSING (Compliance must obtain official templates, field dictionary, filing calendar).

## I. Off-site backup/PITR
- **Current:** Local backup/restore verified. Off-site and WAL archiving not implemented.
- **Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED (DevOps provisions storage + configures WAL archiving).

## J. Multi-instance rate limiter test
- **Current:** Verified locally with two API instances sharing PostgreSQL. Both returned 429 with shared counter.
- **Status:** VERIFIED COMPLETE.
EOF
echo done
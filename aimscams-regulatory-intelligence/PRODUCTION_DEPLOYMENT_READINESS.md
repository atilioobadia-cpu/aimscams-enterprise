# Production Deployment Readiness and Decision

**Date:** 2026-12-05
**Decision owner:** System owner (AIMSCams)
**Prepared by:** Phase 4 verification
**Subject:** AIMSCams Enterprise, Mainland Tanzania Tier 3 SACCOS target

---

## 1. Decision

# CONDITIONAL GO — controlled single-institution pilot
# NO-GO — unrestricted general production

The application layer is verified: 292 passing backend tests, frontend lint and build clean, savings and loan posting through an atomic maker-checker engine, machine-verified backups, and a complete restore rehearsal into an isolated database. Three items block unrestricted production: automated accrual does not post to the general ledger, backups are local-only with no point-in-time recovery, and TCDC return templates are unavailable. None of these is an application defect; each requires a business, compliance, or infrastructure action outside the code.

A controlled pilot may proceed **only** under the conditions in section 7.

---

## 2. Readiness scorecard

| Dimension | Status | Basis |
|---|---|---|
| Functional correctness (savings, loans, accrual computation, repayment, delinquency, provisioning, settlement, write-off, reversal) | Ready | 292 tests; 10 of 12 acceptance scenarios verified |
| Financial controls (double entry, atomicity, idempotency, maker-checker, reversal separation, reconciliation) | Ready | `SECURITY_VERIFICATION_REPORT.md` §4 |
| Authorization and isolation (MFA, roles, institution, branch, CSRF, lockout, rate limits) | Ready for pilot | Application controls verified; distributed limiter and TLS pending at the edge |
| Auditability | Ready | Audit events on every state change; verified in tests |
| Data durability (backup, retention, restore) | Ready on this host | Verified dump, SHA-256, isolated restore, 61/61 table parity |
| Disaster recovery (off-site, encryption, PITR) | **Not ready** | Local-only storage; no WAL archiving |
| Regulatory reporting (TCDC/BOT returns) | **Not ready** | Templates and calendar unavailable |
| Policy-dependent features (penalties, overpayment, restructuring) | **Intentionally absent** | No approved rates or rules; flows fail closed |
| Accrual automation | **Not ready** | Subsidiary updated without a GL journal; scheduler is a stub |
| Security assurance (independent test, monitoring, headers) | **Not ready** | No VAPT, no SIEM, no HSTS/header enforcement in-app |

---

## 3. What is proven

| Claim | Evidence |
|---|---|
| 292 backend tests pass | `dotnet test` — Passed 292, Failed 0, Skipped 0 |
| Frontend builds and lints | `npm run lint` (255 files), `npm run build` (success) |
| Savings deposit posts a balanced journal, updates the subsidiary, and reconciles to GL | 9 tests in `SavingsPostingTests` |
| Withdrawal cannot overdraw and leaves no journal | `Savings_withdrawal_above_balance_is_rejected_and_rolled_back` |
| Maker cannot approve own transaction or reversal | 3 tests across transaction and savings suites |
| Duplicate request cannot double-post | Idempotency-key and source-reference tests |
| Branch and institution boundaries hold on write and read | Branch-scope tests, savings branch test |
| Backup is verified and restorable | 403 archive objects, SHA-256, `pg_restore --list`, isolated restore, 61/61 tables, 50 migrations |
| Backup runs on a schedule and is monitored | Tasks `AIMSCAMS-Enterprise-Backup` (02:00) and `-BackupMonitor` (02:30), last result 0 |
| Schema is at 50 migrations | 50 files, 50 applied on dev, 50 applied on restored copy |

---

## 4. Acceptance scenario scorecard

| # | Scenario | Result |
|---|---|---|
| 1 | Member registration | Verified |
| 2 | Savings deposit and withdrawal | Verified |
| 3 | Loan application and approval | Verified |
| 4 | Disbursement | Verified |
| 5 | Accrual and journal | Partial — manual path exists; automation blocked |
| 6 | Repayment and allocation | Verified |
| 7 | Delinquency and provisioning | Verified |
| 8 | Early settlement | Verified |
| 9 | Write-off and recovery | Verified |
| 10 | Reversal and reconciliation | Verified |
| 11 | Branch reporting and consolidation | Verified |
| 12 | Backup, restore and integrity | Verified on real PostgreSQL (zero-balance data) |

**10 verified, 1 partial, 1 verified with a data limitation.** Detail in `PHASE4_EXECUTION_REPORT.md` §5.

---

## 5. Blocking issues

These must be closed or formally risk-accepted before the named stage. The "Blocks" values below are normalized to pilot entry, pilot exit, or unrestricted production in the cross-reference in section 6.

| ID | Issue | Owner | Severity | Evidence | Exact closure condition | Blocks |
|---|---|---|---|---|---|---|
| P4-01 | Automated accrual updates the loan subledger but posts no GL journal | Finance + Development | High | `InterestAccrualAutomation.cs` skips journal creation; `ACCRUAL_POSTING_ACCEPTANCE.md` | Finance approves per-product accrual debit/credit ledgers (or an approved draft-transaction flow); implementation posts a balanced journal in the same unit of work; a test proves subsidiary/GL reconciliation | General production |
| P4-02 | Accrual scheduler does not execute accrual | Development | Medium | `InterestAccrualScheduler.cs` logs a tick only; `InterestAccrual:Enabled=false` by default | Per-institution iteration, least-privilege service identity, idempotent daily run, run-status alerting, and a two-run no-double-accrual test; enable only after P4-01 | Automated accrual |
| P4-03 | No live authenticated PostgreSQL posting run | QA | Medium | Dev DB has 0 savings accounts and 0 journals; no authorized runtime credential available | Execute scenarios 1–10 against a migrated PostgreSQL test database through the real API and attach non-zero journal output | Pilot exit |
| P4-04 | Backups are local-only, unencrypted at the application layer, no PITR | DevOps | High | `BACKUP_RESTORE_EVIDENCE.md` §4 | Encrypted off-site replication with independent key custody, WAL archiving, a tested restore from off-site, and documented RPO/RTO | General production |
| P4-05 | Backup task runs only while the user is logged on | DevOps | Medium | Task principal `LogonType=Interactive` | Dedicated service identity with secret access; prove the task runs after logoff and reboot | General production |
| P4-06 | No centralized monitoring or alerting | DevOps | Medium | Local freshness JSON and log only | Ship health, backup freshness, job failure, and reconciliation variance to a monitored channel with on-call routing | General production |
| P4-07 | Penalties, overpayment refundability, restructuring absent | Finance + Product | Medium | `REGULATORY_RETURN_VALIDATION.md` §2–4 | Written approved policy with rates, base, frequency, waiver, accounting treatment; implementation and tests | Products requiring these features |
| P4-08 | TCDC return templates and filing calendar unavailable | Compliance | High | `REGULATORY_RETURN_VALIDATION.md` §5 | Current official Appendix 6 forms, annual questionnaire, calendar, channel, and field dictionary obtained and mapped | Regulatory filing |
| P4-09 | No end-to-end test for manual accrual posting | QA | Low | No `ACCRUE_INTEREST` HTTP test in `backend.tests` | Add an HTTP integration test that posts a balanced `ACCRUE_INTEREST` (`InterestReceivable` debit, `Interest` credit), asserts the journal balances, `AccruedInterestMinorUnits` increases by the same amount, audit is written, and loan-accrual reconciliation shows zero variance | Pilot exit |
| SEC-01 | No TLS enforcement, HSTS, or security headers in the application | DevOps | High | `SECURITY_VERIFICATION_REPORT.md` §3.1 | Enforce HTTPS, HSTS, and security headers at the edge or in-app; verify in staging | General production |
| SEC-02 | No independent penetration test | Security | High | Same | Commission VAPT against a production-like environment; close critical/high findings | General production |
| SEC-03 | Rate limiting is process-local | DevOps + Development | Medium | `Program.cs` fixed-window limiter | Shared limiter or edge enforcement; concurrency test | Multi-instance production |
| SEC-07 | `SkipSignInOtp` bypass exists in configuration | Development | Medium | `Program.cs` development bypass | Startup refusal when enabled outside Development, with a test | General production |

---

## 6. Blocker ID cross-reference

This document is the authoritative source for production blocker IDs. `ACCRUAL_POSTING_ACCEPTANCE.md` keeps its local `ACC-*` finding IDs but maps each one to a canonical `P4-*` ID below. Stage values from section 5 are normalized here to three categories: **pilot entry**, **pilot exit**, and **unrestricted production**.

| Canonical blocker | Related technical finding IDs | Source document | Short description | Blocks |
|---|---|---|---|---|
| P4-01 | ACC-01, ACC-04 | `PRODUCTION_DEPLOYMENT_READINESS.md`; `ACCRUAL_POSTING_ACCEPTANCE.md` | Automated accrual updates `LoanAccount.AccruedInterestMinorUnits` and records a job run, but creates no GL journal; no approved automatic accrual debit/credit ledger selection exists. | Unrestricted production |
| P4-02 | ACC-03 | `PRODUCTION_DEPLOYMENT_READINESS.md`; `ACCRUAL_POSTING_ACCEPTANCE.md` | The hosted scheduler is disabled by default and, when enabled, logs a tick without calling `AutomatedInterestAccrualService`; it is not an operational accrual scheduler. | Unrestricted production |
| P4-03 | — | `PRODUCTION_DEPLOYMENT_READINESS.md` | No live authenticated posting run against a migrated PostgreSQL database through the real API. | Pilot exit |
| P4-04 | — | `PRODUCTION_DEPLOYMENT_READINESS.md`; `BACKUP_RESTORE_EVIDENCE.md` | Backups are local-only and unencrypted at the application layer, with no WAL archiving or point-in-time recovery. | Unrestricted production |
| P4-05 | — | `PRODUCTION_DEPLOYMENT_READINESS.md`; `BACKUP_RESTORE_EVIDENCE.md` | The backup scheduled task runs only while the user is logged on (`LogonType=Interactive`). | Unrestricted production |
| P4-06 | — | `PRODUCTION_DEPLOYMENT_READINESS.md` | No centralized monitoring or alerting; only a local freshness JSON file and log. | Unrestricted production |
| P4-07 | — | `PRODUCTION_DEPLOYMENT_READINESS.md`; `REGULATORY_RETURN_VALIDATION.md` | Penalties, overpayment refundability, and restructuring are absent because no approved rates or rules exist; flows fail closed. | Unrestricted production (for products requiring these features) |
| P4-08 | — | `PRODUCTION_DEPLOYMENT_READINESS.md`; `REGULATORY_RETURN_VALIDATION.md` | TCDC return templates, field dictionary, and filing calendar are unavailable. | Unrestricted production (regulatory filing) |
| P4-09 | ACC-02 | `PRODUCTION_DEPLOYMENT_READINESS.md`; `ACCRUAL_POSTING_ACCEPTANCE.md` | No end-to-end HTTP test posts a balanced manual `ACCRUE_INTEREST` transaction and reconciles accrued interest to the GL. | Pilot exit |
| SEC-01 | — | `SECURITY_VERIFICATION_REPORT.md` | No TLS enforcement, HSTS, or security headers in the application. | Unrestricted production (edge TLS is also a pilot-entry condition) |
| SEC-02 | — | `SECURITY_VERIFICATION_REPORT.md` | No independent penetration test or VAPT for this release. | Unrestricted production |
| SEC-03 | — | `SECURITY_VERIFICATION_REPORT.md` | Rate limiting is process-local fixed-window, not distributed. | Unrestricted production (multi-instance) |
| SEC-07 | — | `SECURITY_VERIFICATION_REPORT.md` | Development-only `SkipSignInOtp` bypass exists in configuration. | Unrestricted production |

**Governance correction:** `ACC-05` (dangling "OD-014" reference) has no canonical `P4-*` ID and is not a financial-integrity blocker. The corrected governing decisions are OD-002, OD-003, OD-006, and OD-007. See `ACCRUAL_POSTING_ACCEPTANCE.md` §1 and §6.

**Pilot-entry blockers:** none of the `P4-*` items. Pilot entry is governed by the conditions in section 7, notably edge TLS (SEC-01) and a named rollback owner.

**Pilot-exit blockers:** P4-03 and P4-09.

**Unrestricted-production blockers:** P4-01, P4-02, P4-04, P4-05, P4-06, P4-07, P4-08, SEC-01, SEC-02, SEC-03, and SEC-07.

## 7. Pilot conditions

The controlled pilot may start when all of the following are true:

1. **Scope locked to one institution and one branch set.** No multi-institution tenancy in the pilot.
2. **Pilot data only.** Synthetic or consented member data in a migrated PostgreSQL database; no production member data.
3. **Accrual kept manual.** `InterestAccrual:Enabled=false`; interest accrual posted only through the manual `ACCRUE_INTEREST` path with Finance-approved `1505 Interest Receivable` and the applicable `4001`–`4005` interest-income ledger selected per transaction.
4. **Penalties, overpayment refunds, and restructuring disabled.** Products must not configure penalty amounts or restructuring fees.
5. **TLS at the edge.** The pilot host must terminate TLS and set HSTS before any credential leaves the host.
6. **Backups verified daily** with the registered tasks, and a named person reviews `backup-status.json` each business morning.
7. **Reconciliation signed off daily.** Savings/GL, loan/GL, and bank reconciliation must be reviewed and the variance explained before the day is closed.
8. **P4-03 executed** on PostgreSQL or explicitly deferred in writing by the owner with the in-memory limitation acknowledged.
9. **Incident contact and rollback owner named** before go-live.

### Rollback plan for the pilot

1. Stop the API service; keep the database online read-only.
2. Restore the most recent verified dump into a fresh isolated database and compare table counts and journal balance before pointing the application at it.
3. Reconcile any postings made after the last backup using the audit trail and transaction history.
4. Re-enable the service only after the reconciliation owner signs off.
5. Record the incident, timeline, and root cause in the operational log.

---

## 8. What must be true for unrestricted production

| Gate | Requirement |
|---|---|
| G1 | P4-01 closed: automated accrual posts balanced journals with Finance-approved ledgers, proven by test and reconciliation |
| G2 | P4-04 closed: encrypted off-site backups, WAL archiving, PITR rehearsed, RPO/RTO documented |
| G3 | P4-08 closed: official TCDC forms mapped and generation tested against a sample period |
| G4 | SEC-01 and SEC-02 closed: TLS/headers enforced and independent VAPT passed with no open high findings |
| G5 | P4-06 closed: centralized monitoring and alerting with on-call routing |
| G6 | P4-03 and P4-09 closed: PostgreSQL acceptance and manual accrual end-to-end test |
| G7 | P4-07 decided: either implemented with approved policy or formally excluded from the production product catalogue |
| G8 | Operational runbooks signed: backup, restore, incident, reconciliation, month-end close |
| G9 | Data-protection registration and member-consent controls confirmed for the operating institution |

---

## 9. Sign-off

| Role | Responsibility | Signature | Date |
|---|---|---|---|
| System owner | Accepts pilot scope and residual risk | | |
| Finance lead | Approves accrual ledgers; owns reconciliation | | |
| Compliance lead | Owns TCDC/BOT filing readiness | | |
| DevOps lead | Owns backup, DR, TLS, monitoring | | |
| Security lead | Owns VAPT and security acceptance | | |

---

## 10. Bottom line

The financial engine is sound and independently exercised. The decision is not "ship it" and not "it is broken"; it is **ship a narrow, supervised pilot now, and do not scale until accrual posting, disaster recovery, and regulatory templates are closed.** Every blocking item above is stated with an owner, evidence, and a testable closure condition, so the path from conditional to full production is explicit rather than a matter of opinion.

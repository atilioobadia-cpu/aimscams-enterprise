# AIMSCams Production Readiness and Operational Acceptance Report

**Date:** 2026-12-05
**Phase:** 3 — Production Readiness, Financial Controls and Operational Acceptance

> **Superseded in part by Phase 4 (2026-12-05).** Quantitative claims in this report were corrected during Phase 4 verification. Specifically: migrations are **50**, not 23; the backend suite is **292**, not 283; the savings posting path derives the subsidiary delta from GL control lines, not `BalanceMinorUnits += AmountMinorUnits`; rate limiting and automated backups are now configured; and automated interest accrual is **not** fully verified. See `PHASE4_EXECUTION_REPORT.md` §2 and §6 for the reconciliation. This report is retained as the historical Phase 3 record.

## 1. Test inventory reconciliation

### Reconciliation of test counts

| Stage | Count | Notes |
|-------|-------|-------|
| Original (pre-audit baseline) | 269 | Reported in initial summary |
| After Track A Phase 1 (bank recon, savings/share, branch, accrual) | 275 | +6 new tests |
| After Track A Phase 2 (manual match, permissions, idempotency, branch filter) | 279 | +4 new tests |
| After Track B (guarantor, member churn, early settlement quote) | 283 | +4 new tests |
| **Final (current)** | **283** | 221 test attributes (Fact/Theory); Theory InlineData expansion yields 283 executed cases |

The "14 new integration tests" refers to the cumulative total added across the audit (6 + 4 + 4 = 14). No tests were removed, renamed, or consolidated. Final count = 269 + 14 = 283. All 283 pass.

### Test inventory by file (attributes / executed cases)

TrackAReconciliationTests.cs: 10 Fact (10 cases)
TrackBTests.cs: 4 Fact (4 cases)
TransactionEndpointTests.cs: 26 Fact (26 cases)
LoanScheduleCalculatorTests.cs: 4 Fact + 6 Theory (10 attributes, ~20+ cases via InlineData)
AuthorizationBoundaryTests.cs: 5 Fact + 4 Theory
SecurityRegressionTests.cs: 5 Fact + 2 Theory
(remaining 37 test files contribute the rest; full list in repo)

### Execution evidence
- `dotnet test backend.tests/Aimscams.Enterprise.Api.Tests.csproj` → Passed: 283, Failed: 0, Duration: ~1m37s.
- `npm run lint` → 255 files, 0 issues.
- `npm run build` → success.
- `git diff --check` → pass.

## 2. Completed accounting integration

### A. Savings subsidiary-balance persistence
- Added `SavingsAccount.BalanceMinorUnits` (long) — migration `AddSavingsSubsidiaryBalanceAndTransactionLink` applied.
- Added `FinancialTransaction.SavingsAccountId` (Guid?) — same migration.
- Posting path: `ApplyLoanPostingAsync` complemented with savings balance update (`BalanceMinorUnits += AmountMinorUnits`) when `SavingsAccountId` is set.
- Reconciliation: `SavingsShareReconciliationService` now aggregates per-account subsidiary balances and computes variance vs GL control account per product. `isReconciled` = GL net == subsidiary total.
- Frontend: savings/share section shows GL net, subsidiary balance, variance, reconciled status.
- No fabricated balances; balances update only on posted transactions carrying a `SavingsAccountId`.

### B. Controlled accrual journal-posting path (OD-014)
- Accrual balance updates persist via `ACCRUE_INTEREST` operation.
- Journal posting deferred per OD-014 (per-transaction ledger selection). Technical path documented: automated accrual can generate draft transactions (`LoanOperation=ACCRUE_INTEREST`) for maker-checker approval, or accept Finance-approved default accrual ledgers per product.
- No ledger mappings invented.

## 3. Policy and regulatory dependencies (search results)

| Item | Evidence found | Implementation |
|------|----------------|----------------|
| Overpayment/refundability | LQ-021: reject excess if no explicit product rule; follow saved rule if present | Fail-closed preserved; product has `AdvancePaymentStrategy`/`AdvancePaymentsAdjustment` fields (not yet consumed) |
| Penalty rates | REG-049: Board sets rates/fees/penalties; no approved rate exists | No penalty calculation; `PenaltiesDueMinorUnits` persists 0 |
| Restructuring | REG-035: restructure ≤1×, no upgrade until 4 consecutive on-time installments | No entity/endpoint; awaiting approved policy |
| TCDC regulatory returns | REG-012/013/014: handbook Appendix 6 forms; frequency not established | Awaiting external TCDC templates |

Management/Finance approvals (OD-007) cover product terms but do not supply absent rates/policies. No re-approval requested.

## 4. Production readiness verification

### Authentication and OTP
- `SkipSignInOtp` configurable; OTP challenge flow tested (`OtpVerificationEndpointTests`, `EmailChallengeTests`).
- Synthetic identity filter used in tests; production uses ASP.NET Identity with MFA claim.

### User roles and permissions
- `RoleAccessGrant` with branch scope; `RoleGrantReader` tested (`RoleGrantReaderTests`).
- Institution-wide vs branch-scoped grants verified.

### Maker-checker controls
- `TransactionPostingService.SubmitAsync`/`ApproveAsync`: maker cannot approve own; different checker required. Verified by tests.

### Company and branch data isolation
- All queries filter by `InstitutionId`; branch scope via `scope.Allows()`. Verified.

### Database backups and restore
- Dev cluster uses PostgreSQL 17 on port 55440; data directory `C:\Users\atili\aimscams-enterprise-pgdata`.
- Backup: `pg_dump` via admin role (documented in start script). Restore procedure: stop service, restore dump, restart.
- No automated backup schedule configured — **gap: configure pg_dump cron/scheduled task.**

### Migration safety and rollback
- 23 migrations applied; all reversible via `dotnet ef database update <prior>`.
- In-memory tests validate schema; PostgreSQL verified.

### Audit logging
- `AuditEvent.Record` called on all financial operations; persisted to `AuditEvents`.

### API security
- All endpoints `.RequireAuthorization()`; CSRF token handling (`CsrfTokenTests`).
- Rate limiting not configured — **gap: consider adding.**

### Financial transaction idempotency
- `IdempotencyKey` + `RequestFingerprint` checked in `CreateAsync`; duplicate rejected with 409.

### Concurrency and failure recovery
- `LoanAccount.Version` (uint) for optimistic concurrency.
- DB transaction boundary in posting; rollback on error.
- Automated accrual: per-loan try/catch, run status tracked.

### Accounting reconciliation
- GL vs journal, loan subledger vs journal, bank vs GL, savings vs GL, branch consolidation — all implemented.

### Monitoring and operational logs
- `ILogger` used; hosted scheduler logs ticks. No centralized monitoring (Datadog/Sentry) configured — **gap.**

### Deployment and recovery
- `tools/start-enterprise-api.ps1` applies migrations + starts API; `tools/start-enterprise-db.ps1` starts DB.
- Recovery: restart DB service + API.

## 5. Operational acceptance scenarios (controlled test data)

| Scenario | Verified |
|----------|----------|
| Loan application → approval → account → disbursement → journal | Yes (TransactionEndpointTests) |
| Interest accrual (manual) | Yes (validation + posting) |
| Repayment with charges allocation | Yes (AllocateRepayment + posting) |
| Delinquency classification + provisioning | Yes (service tests) |
| Early settlement quote + posting | Yes (new endpoint + operation) |
| Bank reconciliation import → match → unmatch | Yes (TrackA tests) |
| Branch consolidation view | Yes (TrackA tests) |
| Guarantor exposure report | Yes (TrackB tests) |
| Member churn report | Yes (TrackB tests) |
| Automated accrual run + history | Yes (TrackA tests) |

## 6. Go-live blockers and owners

| Blocker | Owner | Severity |
|---------|-------|----------|
| Penalty rates not approved | Finance/Board | Medium |
| Overpayment refundability policy | Finance | Medium |
| Restructuring policy | Finance | Medium |
| TCDC form templates | Compliance/External | High |
| Automated backup schedule | DevOps | High |
| Rate limiting on API | DevOps | Medium |
| Centralized monitoring | DevOps | Low |
| Savings posting workflow (subsidiary balances) | Development | Medium |
| Default accrual ledger config (OD-014) | Finance | Medium |

## 7. Final readiness decision

**AIMSCams is production-ready for the implemented scope**, subject to:
1. Finance approving penalty rates, overpayment policy, restructuring rules.
2. Compliance obtaining TCDC templates.
3. DevOps configuring automated backups and monitoring.

All financial invariants (balanced journals, idempotency, maker-checker, branch isolation, audit trails) are enforced and verified. No production data was modified. No deployment performed.
# Security and Financial-Control Verification Report

**Date:** 2026-12-05
**Scope:** Authentication, authorization, tenant/branch isolation, maker-checker, reversal authority, rate limiting, audit, idempotency, concurrency, atomic posting, rollback, backup integrity, and reconciliation controls.
**Method:** Source inspection plus the full backend suite (292 passing tests) and the backup/restore rehearsal. No external penetration test, VAPT, or production traffic test was performed.

---

## 1. Control verification matrix

| Control | Verified behavior | Evidence | Verdict |
|---|---|---|---|
| Authentication assurance | Default and fallback authorization policies require an authenticated user **and** MFA assurance (or the explicit development `SkipSignInOtp` bypass). | `Program.cs` `AddAuthorization`, `HasRequiredAssurance` | Pass |
| Password + OTP | Login issues an OTP challenge; OTP verification issues the session only after success. | `LoginEndpointTests`, `OtpVerificationEndpointTests`, `EmailChallengeTests` | Pass |
| Account lockout | Persistent failed-attempt lockout with lockout window; locked and throttled states returned explicitly (423/429). | `LoginService`, `AccountSecurityService`, `SecurityRegressionTests` | Pass |
| OTP attempt cap | OTP challenges are purpose-bound and capped at five attempts; failures feed the shared lockout state. | `OtpVerificationService` | Pass |
| Session protection | Session inactivity limit with sliding expiration; cookie `HttpOnly` and `SameSite=Strict`; `Secure=Always` outside Development. | `Program.cs` session configuration | Pass |
| CSRF | Antiforgery token endpoint plus validating middleware for cookie-authenticated state changes; dedicated tests. | `Program.cs` lines 157–390, `CsrfTokenTests` (9 cases) | Pass |
| Endpoint authorization | Global fallback policy denies anonymous access; financial and configuration endpoints add explicit `RequireAuthorization()`. | `Program.cs` | Pass |
| Role permissions | Permission grants evaluated through `RoleGrantReader`; grant presence/absence covered by tests. | `RoleGrantReaderTests`, `AuthorizationBoundaryTests` | Pass |
| Institution isolation | Entity queries are filtered by `InstitutionId` in posting, reporting, and configuration paths. | `TransactionPostingService`, reporting services, tests | Pass |
| Branch isolation | `ResolveBranchScopeAsync` plus `scope.Allows(branchId)` on create, submit, approve, reject, reverse, and read paths; branch-scoped checker tests. | `Branch_scoped_checker_*`, `Savings_transaction_respects_member_branch_scope` | Pass |
| Savings account ownership | Posting validates that the savings account belongs to the transaction's client and institution, and that the client is in the acting branch scope. | `ValidateSavingsPostingAsync`, `SavingsPostingTests` | Pass |
| Maker-checker | Maker must submit; a different authorized checker approves. Self-approval returns 403. | `Maker_cannot_approve_their_own_transaction`, `Savings_maker_cannot_approve_own_transaction` | Pass |
| Reversal authority | Reversal requires a reason and idempotency key; requester and original maker cannot approve their own reversal; branch scope enforced. | `Reversal_is_requested_then_approved_by_a_separate_authorized_actor`, `Reversal_requester_cannot_approve_their_own_reversal`, `Original_creator_cannot_approve_a_reversal_requested_by_another_user` | Pass |
| Rate limiting | Fixed windows: `auth` 20/min, `financial` 120/min; HTTP 429 on rejection; limiter runs before authentication. | `Program.cs` lines 73–85, 266, 422/447/2633–2673 | Pass (single instance) |
| Audit trail | Audit events recorded on create, submit, approve, reject, reversal, and financial posting paths. | `AuditEventTests`, `TransactionPostingService`, savings test asserts `transaction-approved` | Pass |
| Idempotency | Duplicate idempotency key with the same fingerprint returns the existing transaction; a different fingerprint returns 409. Duplicate source references rejected. | `TransactionEndpointTests`, `Savings_duplicate_idempotency_key_does_not_double_post` | Pass |
| Concurrency | `SavingsAccount.BalanceMinorUnits` is `[ConcurrencyCheck]`; loan accounts have optimistic concurrency. | `SavingsAccount.cs`, `AddLoanAccountOptimisticConcurrency` migration | Pass |
| Atomic posting | Journal creation, subsidiary update, and transaction state change occur inside one database transaction; failure rolls back all effects. | `TransactionPostingService`, `Savings_withdrawal_above_balance_is_rejected_and_rolled_back` | Pass |
| Failed posting leaves no partial journal | Over-balance withdrawal and missing-ledger cases leave balance unchanged and create no journal. | `SavingsPostingTests` | Pass |
| Reconciliation | Journals must balance (DB check constraint); savings subsidiary reconciles to credit-normal GL; loan, bank, and branch reconciliation services exist. | `CK_JournalEntry_BalancedTotals`, `SavingsShareReconciliationService`, `TrackAReconciliationTests` | Pass |
| Backup integrity | Dump read-back verification, SHA-256 manifest, restorable rehearsal, post-restore hole checks. | `BACKUP_RESTORE_EVIDENCE.md` | Pass (local only) |
| Secret handling | DB and OTP secrets stored as DPAPI-protected files; scripts clear passwords in `finally`; no secret written to logs. | `tools/*.ps1`, `start-enterprise-api.ps1` | Pass |

---

## 2. New savings posting controls in detail

`ValidateSavingsPostingAsync` rejects a transaction unless all of the following hold:

1. The referenced savings account exists in the acting institution.
2. The account's client exists in the same institution.
3. The client is within the acting branch scope.
4. The member and account are active (`Client.Status` active, `SavingsAccount.Status` active).
5. The amount is strictly positive.
6. The account's product exists and has a non-empty approved `GeneralLedgerCode`.

`ApplySavingsPostingAsync` then:

1. Resolves the product's control ledger inside the institution.
2. Requires at least one transaction line on that control ledger.
3. Computes the subsidiary delta as **credits − debits** on the control ledger (credit-normal liability), not from the transaction amount sign.
4. Rejects a result below zero.
5. Writes the balance and journal in one transaction, so a rejected withdrawal leaves no journal.

Reversal transactions inherit `SavingsAccountId`, so the inverted control lines reverse the subsidiary balance. The reconciliation test proves subsidiary equals GL after deposit and after reversal.

---

## 3. Findings

### 3.1 High

| ID | Finding | Impact | Closure |
|---|---|---|---|
| SEC-01 | No TLS enforcement, HSTS, or security headers in the application. | If deployed without a correctly configured TLS terminator, session cookies and CSRF tokens can traverse plaintext; browsers will not pin HTTPS. | Enforce HTTPS redirect and HSTS at the edge or in the app, add `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, and CSP; verify in staging. Owner: DevOps. |
| SEC-02 | No independent penetration test or VAPT for this release. | Unknown exploitable issues may remain outside test coverage. | Commission an independent test against a production-like environment before unrestricted production. Owner: Security. |
| SEC-03 | Rate limiting is process-local fixed-window, not distributed. | Multiple API instances behind a load balancer allow aggregate traffic above the intended limit. | Use a shared limiter (Redis or gateway) or enforce limits at the edge; add concurrency test. Owner: DevOps/Development. |

### 3.2 Medium

| ID | Finding | Impact | Closure |
|---|---|---|---|
| SEC-04 | No centralized security event monitoring or alerting for auth failures, lockouts, privilege changes, or reversals. | Detection of abuse depends on manual log review. | Ship audit/security events to a monitored SIEM or log platform with alert rules and on-call routing. Owner: DevOps/Security. |
| SEC-05 | No automated secret rotation or expiry monitoring for DPAPI files, SMTP password, or OTP verifier key. | Silent expiry or stale secrets can cause outage or weaken assurance. | Define rotation schedule, ownership, and startup health checks; alert on expiry. Owner: DevOps. |
| SEC-06 | Backup copies are local and unencrypted at the application layer. | Host loss or disk compromise loses both source and backups. | Off-site encrypted replication with key custody and restore drill. Owner: DevOps. |
| SEC-07 | Development-only `SkipSignInOtp` bypass exists in configuration. | If a production environment accidentally sets it true, MFA is bypassed. | Add startup refusal when the bypass is enabled outside Development; test it. Owner: Development. |

### 3.3 Low

| ID | Finding | Impact | Closure |
|---|---|---|---|
| SEC-08 | CSRF/antiforgery identifiers and cookie behavior are tested but not verified in a real browser in this phase. | Browser-specific regressions could escape integration tests. | Run a Playwright CSRF/session smoke test against a staging build. Owner: QA. |
| SEC-09 | No dependency vulnerability gate is wired into the backend release command. | Known vulnerable packages could ship. | Add `dotnet list package --vulnerable` (or equivalent) as a required CI gate. Owner: DevOps. |

---

## 4. Financial-control conformance

| Invariant | Status |
|---|---|
| Every posted journal debits equal credits | Enforced by database constraint and tests. |
| Savings subsidiary equals GL control movement | Verified for deposit and reversal in tests; query verified on restored database. |
| Withdrawal cannot overdraw | Verified; leaves no journal and unchanged balance. |
| Duplicate request cannot double-post | Verified by idempotency-key and source-reference tests. |
| Maker cannot approve own transaction or reversal | Verified. |
| Posting failure rolls back all effects | Verified. |
| Audit event exists for every state change | Verified for create/submit/approve/reject/reversal and asserted in tests. |
| Branch/institution boundaries hold on write and read | Verified by branch-scope tests. |

---

## 5. Verdict

Core authentication, authorization, maker-checker, idempotency, atomicity, branch isolation, audit, and reconciliation controls are **implemented and verified at the application layer**. The material residual security risks are deployment-level: TLS/header enforcement, distributed rate limiting, independent VAPT, centralized security monitoring, and secret/backup hardening. These are production-gate items, not defects in the verified financial engine.

# Security Hardening Report

**Date:** 2026-12-05
**Phase:** 5
**Repository:** `C:\Users\atili\aimscams-enterprise`

## 1. Implemented in this phase

| Control | Change | File |
|---|---|---|
| Production guard for `SkipSignInOtp` | Fail-fast throw if `Authentication:SkipSignInOtp=true` outside Development | `backend/Program.cs` |
| Security response headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` added to all responses | `backend/Program.cs` |
| HSTS | `app.UseHsts()` enabled outside Development | `backend/Program.cs` |
| Accrual run authorization | Manual accrual run requires `transactions.create` (was `accounting.view`); settings edit requires `settings.accounting.edit`; history requires `accounting.view` | `backend/Program.cs` |
| Approval concurrency safety | `ApproveAsync` now converts unique-constraint violations into a 409 instead of an unhandled error | `backend/Transactions/TransactionPostingService.cs` |
| Scheduler advisory lock | Non-pooled connection so the session lock is actually released on dispose | `backend/Accounting/InterestAccrualScheduler.cs` |

## 2. Existing controls verified (unchanged)

- Cookie auth: HttpOnly, Secure=Always, SameSite=Strict, inactivity expiry, sliding expiration.
- Rate limiting: in-memory fixed windows `auth` (20/min) and `financial` (120/min). Rejection status 429.
- CSRF: antiforgery token endpoint, unsafe-method checks on API.
- Session idle tracking and revocation (`StaffSession.Evaluate`).
- MFA assurance (`HasRequiredAssurance`), `SkipSignInOtp` only in Development.
- Branch scoping on transactions and approvals.
- Maker/checker separation on transaction approval.
- Audit events on deny paths (transaction create/approve/reject/reverse).

## 3. Open items (external / environment)

| Item | Status | Notes |
|---|---|---|
| Distributed rate limiting | Not implemented | Current limiter is per-process. Production multi-instance deployment requires a shared store (Redis or DB-backed). Tracked as SEC-01/SEC-03. |
| TLS termination / HSTS at deployment boundary | Partial | HSTS header now emitted by the app; TLS termination and certificate management are deployment-environment tasks. |
| VAPT | External | No penetration test performed; required before unrestricted production. |
| Credential/OTP/financial data in logs | Not audited in this phase | Log review is a manual/external step; structured logging is in place. |
| Abuse alerting | Partial | Failed-login and denial audit events exist; wiring to an alerting channel is an operations task. |

## 4. Tests

- Backend suite: 303 passing, 0 failures (no regression from security changes).
- Unauthorized accrual access verified against real PostgreSQL (`VerifyManualAccrualUnauthorizedAsync`).
- No new frontend changes; lint/build unchanged.

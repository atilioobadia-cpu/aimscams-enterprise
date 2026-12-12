# Security Acceptance Report

**Date:** 2026-12-05
**Phase:** 6

## 1. Implemented controls (verified in code)

| Control | Verification |
|---|---|
| HSTS | `app.UseHsts()` outside Development |
| Security headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` added in middleware |
| SkipSignInOtp production guard | Startup throws if `SkipSignInOtp=true` outside Development |
| OTP enforcement | `HasRequiredAssurance` in authorization policy; MFA required |
| Cookie security | HttpOnly, Secure=Always, SameSite=Strict, inactivity expiry, sliding expiration |
| CSRF | Antiforgery token endpoint; unsafe-method checks on API |
| Rate limiting | In-memory fixed windows `auth` (20/min), `financial` (120/min); 429 on rejection |
| Role/branch authorization | Branch scoping on transactions and approvals; maker cannot approve own |
| Audit | Audit events on state changes and denial paths |
| Accrual authorization | Settings view/edit and run gated by `settings.accounting.view/edit` and `transactions.create` |

## 2. External / not verified

| Control | Status | Required for |
|---|---|---|
| TLS termination at deployment edge | Not verified in this environment | Pilot entry (edge TLS required) |
| Distributed rate limiting | Not implemented (process-local) | Multi-instance production |
| Independent VAPT | Not performed | Unrestricted production |
| Sensitive-data log review | Not audited | Unrestricted production |
| Abuse alerting wired to a channel | Partial (events exist, channel not wired) | Unrestricted production |

## 3. Conclusion

Application-level security controls are implemented and code-verified. Edge TLS, distributed limiting, and VAPT are external/infrastructure items. Controlled pilot requires edge TLS before credentials leave the host.

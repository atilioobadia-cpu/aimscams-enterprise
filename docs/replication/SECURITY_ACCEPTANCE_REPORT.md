# Security acceptance report

Acceptance run: 2026-11-18. Branch: `feature/staff-access`. Audited tree:
`b5c774e542796c011a29f201b66752be71f70d19` plus the tested acceptance fixes.

This report separates local, synthetic verification from live and production
acceptance. Passing local tests are not a production security approval.

## Scope and method

- Read backend authorization, authentication, session, messaging and endpoint
  wiring in `backend/Program.cs`, `backend/Access/`, `backend/Messaging/` and
  `backend/Auditing/`.
- Ran 97 backend tests and 110 frontend Playwright tests with synthetic data.
- Ran lint, build, npm audit, locked npm restore, locked .NET restore, both
  `dotnet format whitespace` checks and a NuGet vulnerability query.
- Scanned tracked text files for inline secret patterns without printing values.
- Did not alter live Wakandi, live user access, production data or real
  financial state. No real OTP, password, cookie or token value is reproduced.

Evidence logs are in `evidence/acceptance-2026-11-18/logs/`.

## Focused audit results

| Area | Local result | Live/production result |
|---|---|---|
| Authentication | Password sign-in creates an email challenge; OTP verification is consumed once. `backend/Program.cs:25-55` sets the MFA-assured default and fallback policy. `LoginEndpointTests` and `OtpVerificationEndpointTests` cover lockout, challenge creation, expired/exhausted challenges and cross-purpose challenge rejection. | Not verified against live Wakandi or production. |
| Session lifecycle | HttpOnly, Secure and SameSite=Strict cookies; 24-hour sliding inactivity window (`Program.cs:25-43`). `DevelopmentSignInTests.Session_slides_for_24_hours_then_expires_without_activity` passes. Reset revokes active sessions. | Real production session revocation and cookie behavior unverified. |
| Password security | ASP.NET Core Identity hashing; policy rejection tested in `PasswordResetFlowTests.A_rejected_password_does_not_burn_the_reset_grant`. No plaintext password is committed. | Password policy has no business approval. |
| MFA behavior | Email OTP implemented. `OtpVerificationEndpointTests` proves a reset challenge cannot authenticate sign-in. | Live source supports phone and email OTP; no live endpoint capture. SMS provider does not exist. |
| Recovery | Reset service implements expiry, lockout, single-use grants and session revocation; three anonymous endpoints map 429/503/423/401/400 states. | Live reset endpoints, real delivery and owner flow mapping unverified. See A-01. |
| Role management | `RoleManagementEndpointTests`, `RoleGrantReaderTests` and frontend role-management tests cover grants and UI behavior. | No production role assignment was changed. |
| Permission enforcement | `AuthorizationBoundaryTests` denies anonymous, password-only and split-identity requests; unannotated endpoints reject anonymous by fallback policy. Frontend `route-guard.spec.ts` covers hidden navigation and access-denied states. | Production grant data and role design are unapproved. |
| Branch restrictions | `BranchAccessTests` covers missing grants, cross-branch denial, cross-institution denial, non-combining grants and fail-closed missing/ambiguous scope. `BranchEndpointTests` covers endpoint behavior. | Production branch topology was not supplied. |
| API authorization | `RoleAccessGrants` are enforced server-side. `User_creation_is_unavailable_until_secure_provisioning_is_implemented` returns 405; client endpoints deny MFA users without persisted scoped grants. | No live API authorization trace was captured. |
| Privilege escalation | First-admin bootstrap rejects missing institution, empty password and invalid email before database access. User creation remains unavailable. Development OTP bypass requires both `IsDevelopment()` and an explicit config flag. | Production configuration of the development bypass was not inspected; it must remain disabled. |
| Input validation | Fluent validation and DTO annotations are used; `SmtpEmailSender` validates recipient/sender/subject/body and rejects subject CRLF. Synthetic form tests cover required fields. | No live fuzzing or business-validation approval. |
| SQL injection | Data access uses EF Core/LINQ. The only raw SQL is a fixed advisory-lock statement in `FirstAdministrator.cs:40`; it contains no user input. | No production database probe was performed. |
| Cross-site scripting | No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function` usage was found in `src/`. React escapes rendered text. | No live payload test was performed. |
| CSRF where applicable | Cookie auth is HttpOnly, Secure and SameSite=Strict. No explicit antiforgery-token test exists; this is a residual gap, not a pass. | Production origin/cookie configuration is unverified. |
| Rate limiting | Login and reset services return 429 on throttling; `LoginEndpointTests` covers escalating lockout. Reset endpoints map throttling to 429 and verify/complete lockout to 423. | Real distributed throttling and production limits are unverified. |
| Sensitive information exposure | Tracked-text scan: 0 inline secret-pattern findings. No credentials, OTPs, cookies or tokens are in docs, logs or commits. `Email:Password` is intentionally absent from appsettings. | Production secret store and TLS chain are unverified. |
| Audit logs | `AuditEvent` entity, migration and `AuditEventTests` cover actor, target and institution capture. Coverage of every mutation is not established. | Production audit retention and review process are unverified. |
| Dependency vulnerabilities | `npm audit`: 0 vulnerabilities. `dotnet list package --vulnerable --include-transitive`: no vulnerable packages. Locked npm and .NET restores pass. | No continuous production dependency monitoring is configured. |

## Additional findings

1. The committed SMTP host conflicts with unresolved blocker B-003/Q-006. It is
   configuration evidence only, not approved production configuration.
2. No SMS abstraction was added because no provider, sender ID or credentials
   exist. This is deliberate, not a completed SMS implementation.
3. The default PATH resolves to a .NET host without an SDK. Verification used
   `C:\Users\atili\.dotnet\dotnet.exe`; `global.json` was not changed. The PATH
   failure is preserved as a separate log.
4. Automated axe checks pass, but they do not prove accessibility compliance.
5. Visual review remains a separate, unmet acceptance gate.

## Security determination

**NO-GO for production.** Local authentication, authorization, validation,
dependency and secret-exposure checks pass with synthetic data. Live/production
configuration, real delivery, production grant data, CSRF token design, audit
coverage and human visual review remain unresolved.

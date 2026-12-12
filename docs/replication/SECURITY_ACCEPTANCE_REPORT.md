# Security acceptance report

Acceptance run: 2026-11-18. Branch: `feature/staff-access`. Audited tree:
`b5c774e542796c011a29f201b66752be71f70d19` plus the tested acceptance fixes.

This report separates local, synthetic verification from live and production
acceptance. Passing local tests are not a production security approval.

## Current security status note — 2026-11-27

This report is a historical 2026-11-18 security baseline. The later A-02/A-06
implementation added branch-scope enforcement to transaction, import,
journal-line and reconciliation paths, audit entity/correlation metadata,
CSRF-protected multipart import upload, and focused backend and browser tests.
See `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md` and
`POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md` for current local evidence. The
independent read-only security review returned in this cycle is recorded in
`INDEPENDENT_SECURITY_REVIEW_2026-11-28.md`: it found no confirmed exploitable
endpoint authorization defect in the reviewed A-02/A-06 surface but remained
BLOCKED for final acceptance because production origin/proxy/cookie/TLS,
audit immutability, secret-store and monitoring evidence are unresolved. The
statements below about A-02/A-06 branch-scope absence and the older test counts
remain historical. Production CSRF, secret-store, TLS and visual-review gates
remain open, and production security acceptance remains `NO-GO`.

## Scope and method

- Read backend authorization, authentication, session, antiforgery, messaging
  and endpoint wiring in `backend/Program.cs`, `backend/Access/`,
  `backend/Messaging/` and `backend/Auditing/`.
- Ran 114 backend tests in Release mode, including five explicit CSRF-token and
  nine new security-regression cases, and 116 frontend Playwright tests with
  synthetic data.
- Ran lint, build, npm audit, locked npm restore, locked .NET restore, all four
  `dotnet format whitespace` checks and NuGet advisory queries.
- Scanned the working-tree contents of 316 tracked text files for inline secret
  patterns in the fresh audit run; no values were printed and no findings were
  reported.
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
| CSRF where applicable | ASP.NET Core antiforgery is enforced for unsafe cookie-authenticated `/api` requests except explicitly anonymous endpoints. The token is served by `GET /api/antiforgery/token` with `no-store`; the cookie is HttpOnly and SameSite=Strict and uses Secure Always outside development. `backend.tests/CsrfTokenTests.cs` proves no-store token issuance, missing-token rejection, valid-token success, cross-cookie-jar rejection and safe GET without a token. Frontend state-changing requests send `RequestVerificationToken`, and the cache is cleared after logout or session expiry. | Production origin, proxy and cookie configuration are unverified. Local CSRF tests pass; this is not production security approval. |
| Rate limiting | Login and reset services return 429 on throttling; `LoginEndpointTests` covers escalating lockout. Reset endpoints map throttling to 429 and verify/complete lockout to 423. | Real distributed throttling and production limits are unverified. |
| Sensitive information exposure | Tracked-text scan: 0 inline secret-pattern findings. No credentials, OTPs, cookies or tokens are in docs, logs or commits. `Email:Password` is intentionally absent from appsettings. | Production secret store and TLS chain are unverified. |
| Audit logs | `AuditEvent` entity, migration and `AuditEventTests` cover actor, target and institution capture. Coverage of every mutation is not established. | Production audit retention and review process are unverified. |
| Dependency vulnerabilities | `npm audit`: 0 vulnerabilities. `dotnet list package --vulnerable --include-transitive`: no vulnerable packages. Locked npm and .NET restores pass. Both advisory checks are wired into CI. | CI checks are point-in-time; no continuous production dependency monitoring is configured. |

## Additional findings

1. The committed SMTP host conflicts with unresolved blocker B-003/Q-006. It is
   configuration evidence only, not approved production configuration.
2. No SMS abstraction was added because no provider, sender ID or credentials
   exist. This is deliberate, not a completed SMS implementation.
3. The default PATH resolves to a .NET host without an SDK. Verification used
   `C:\Users\atili\.dotnet\dotnet.exe`; `global.json` was not changed. The PATH
   failure is preserved as a separate log.
4. Automated axe checks pass on the foundation and on an open row action menu,
   but they do not prove accessibility compliance.
5. Visual review remains a separate, unmet acceptance gate.
6. Secret-pattern scanning and NuGet advisory checks are now CI gates. They are
   additional checks, not a complete secret-management or supply-chain audit.
7. The shared three-dot row menus and page-size selectors were rendered and
   exercised in Chromium with synthetic data. No actual save, permission or
   financial workflow was implied by those interactions.
8. Fixed in commit `092b731a158249b88063fef33212cd38575701a8`: `/api/loans`
   now requires `loans.view`/`loans.create`, ignores caller-supplied institution
   IDs and scopes reads and writes to the authenticated user’s institution.
9. Loan application create now requires `loans.create`; reject now requires
   `loans.approve`. Regression tests assert both denial and success paths.
10. OTP verification now uses an injected `TimeProvider`, removing a clock
    mismatch that could make expiry depend on the service instance.
11. Password reset grants now carry an EF concurrency token, and a stale
    concurrent completion cannot report success.
12. P0 branch-scope enforcement remains open system-wide. At the historical
    baseline, no endpoint called `BranchAccess.IsAllowed`. Later A-02/A-06 work
    enforces action permission plus authorized branch scope on transaction,
    import, journal-line and reconciliation paths, with fail-closed denial, but
    the system-wide remediation and owner decision for other resources remain
    required.
13. Session lock and reauthentication states remain unreachable; their endpoints
    return 400 and the overlay is not mounted.
14. OTP resend remains anonymous and does not invalidate earlier codes. Password
    reset and loan approval do not emit the full audit events required for
    production acceptance.

## Evidence for the added gates

- CSRF: `evidence/acceptance-2026-11-18/logs/csrf-backend-tests.log` and
  `backend-tests-row-actions.log`.
- Secret patterns: `secret-scan-row-actions.log`,
  `secret-scan-final-staged.log` and `secret-scan-final-committed.log`; the latter
  two scanned staged and final committed working-tree content respectively.
- NuGet advisories: `nuget-advisories-all.log` and
  `nuget-advisories-row-actions.log`; the successful local run set `DOTNET` to
  `C:\Users\atili\.dotnet\dotnet.exe`.
- Locked restores: `npm-ci-row-actions.log` and `dotnet-restore-row-actions.log`.
- Interactive controls: `ui-controls-capture.log`,
  `evidence/acceptance-2026-11-18/ui-controls/ui-controls-check.json` and four
  desktop/mobile captures.
- Independent audit regressions: `audit-final-backend-tests.log` and
  `audit-constraints-backend-tests-release.log` include
  `backend.tests/SecurityRegressionTests.cs`; `audit-final-migration-recovery-verification.json`
  records the fresh isolated rehearsal.

## Security determination

**NO-GO for production.** Local authentication, authorization, validation,
antiforgery, dependency and secret-exposure checks pass with synthetic data.
The 2026-11-28 independent security review did not establish a confirmed
exploitable endpoint authorization defect in the reviewed A-02/A-06 surface,
but it is BLOCKED for final acceptance. Live/production configuration, real
delivery, production grant data, production CSRF origin/cookie proof, audit
immutability and coverage, secret store, monitoring evidence and human visual
review remain unresolved.

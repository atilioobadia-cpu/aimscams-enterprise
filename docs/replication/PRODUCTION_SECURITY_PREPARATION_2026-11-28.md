# Production security preparation — 2026-11-28

Read-only independent review by `security-reviewer`, task `OWNER-PENDING-06-SECURITY-PREP`. No files were modified by the reviewer, no production access occurred, and no secrets were exposed. This report preserves final acceptance `FAIL` and production `NO-GO`.

## Scope

Inspected: `backend/Program.cs`, `backend/appsettings.json`, `backend/appsettings.Development.json`, `backend/EnterpriseDbContext.cs`, `backend/Auditing/AuditEvent.cs`, `backend/Messaging/SmtpEmailSender.cs`, `backend/Access/AuthenticationSessionService.cs`, `backend/Access/AccountSecurityService.cs`, `src/api/csrf.ts`, `backend.tests/CsrfTokenTests.cs`, `backend.tests/SecurityRegressionTests.cs`, `backend.tests/TransactionEndpointTests.cs`, `.github/workflows/ci.yml`, `package.json`, `scripts/scan-secrets.mjs`, `scripts/check-nuget-advisories.mjs`, `CONSTRAINTS.md`, and existing security/acceptance documents under `docs/replication/`.

Not treated as runtime proof: deployed production configuration, reverse proxy/TLS terminator, secret store, monitoring/alerting platform, database grants/triggers in production, and CI run logs beyond source references.

## Findings by severity

| Severity | Finding | Evidence class | Evidence | Outcome |
|---|---|---|---|---|
| High | Reverse proxy and forwarded headers are not configured in application startup. No `UseForwardedHeaders`, `ForwardedHeadersOptions`, trusted proxy list, `UseHsts`, or `UseHttpsRedirection` was found. | VERIFIED absence; production behavior UNKNOWN | `backend/Program.cs:37-145,209-332,1947-1953`; grep found no startup matches | Production edge behavior cannot be verified from dev settings. |
| High | Audit-event immutability/access restrictions are not enforced at database level. No trigger, RLS, append-only constraint, REVOKE/GRANT policy, WORM, or retention control was observed. | VERIFIED absence; production controls UNKNOWN | `backend/Auditing/AuditEvent.cs:3-69`; `backend/EnterpriseDbContext.cs:20,288-298`; `backend/Migrations/20261114153430_AddAuditEvents.cs:15-41`; normal writes in `TransactionPostingService.cs` and `TransactionImportService.cs` | Audit trail is not proven tamper-resistant. |
| Medium | Production CSRF origin/proxy/cookie/TLS behavior is not verifiable from local tests. | PARTIALLY VERIFIED locally; production UNKNOWN | `backend/Program.cs:132-141,293-332`; `src/api/csrf.ts:23-49`; `backend.tests/CsrfTokenTests.cs:21-163` | Local controls exist; deployed trust boundary remains open. |
| Medium | Secret-store integration and TLS secret handling are not evidenced. The app fails closed when email config is missing, but no production secret provider is observed. | PARTIALLY VERIFIED fail-closed; production UNKNOWN | `backend/Messaging/SmtpEmailSender.cs:17-28`; `backend/appsettings.json:8-14`; CI pattern scan only | Production secret injection, TLS, and SMTP StartTLS require external evidence. |
| Medium | Monitoring/alerting for security events is not evidenced. Health endpoints exist, but no monitoring/alerting/OTel/Serilog security telemetry config was found. | PARTIALLY VERIFIED health checks; monitoring UNKNOWN | `backend/Program.cs:142-143,1947-1952`; `CONSTRAINTS.md:55-58` | Security events may be undetected in production. |
| Low | Session cookie settings are strong in code, but behavior behind a real proxy is unproven. | PARTIALLY VERIFIED | `backend/Program.cs:40-44`; `backend/Access/AuthenticationSessionService.cs:39-75,145-173` | Production cookie behavior requires runtime evidence. |
| Informational | CI/dev controls provide a baseline but are not production proof. | VERIFIED | `.github/workflows/ci.yml:12-95`; `CONSTRAINTS.md:20-36,55-58` | Keep gates mandatory; do not treat them as deployed posture. |

## Claim table

| Claim | Status | Evidence |
|---|---|---|
| CSRF token endpoint returns token with `no-store`; unsafe cookie-auth API requests enforce the token with a JSON error contract. | PASS locally; production UNKNOWN | `backend/Program.cs:293-332`; `backend.tests/CsrfTokenTests.cs:21-163`; `src/api/csrf.ts:23-49` |
| Auth cookie is HttpOnly, SameSite=Strict, Secure=Always, sliding 24h. | PASS in code; production UNKNOWN | `backend/Program.cs:40-44` |
| Antiforgery cookie is HttpOnly, SameSite=Strict, Secure outside development. | PASS in code; production UNKNOWN | `backend/Program.cs:132-141` |
| Forwarded headers, HSTS, HTTPS redirection, and DataProtection key management are configured. | NOT VERIFIED / missing in inspected startup | `backend/Program.cs` |
| Audit events are written for key transaction/import actions. | PASS in code | `backend/Auditing/AuditEvent.cs:18-49`; `TransactionPostingService.cs:100,129,270,317,422,555`; `TransactionImportService.cs:190,260,363,433` |
| Audit events are immutable/tamper-resistant in storage. | NOT VERIFIED | `EnterpriseDbContext.cs:288-298`; `AddAuditEvents.cs:15-41` |
| Secrets are managed by an approved production secret store. | NOT VERIFIED | `SmtpEmailSender.cs:17-28`; `appsettings.json` contains no password key |
| TLS chain and SMTP StartTLS are verified in production. | NOT VERIFIED | `SmtpEmailSender.cs:53` |
| Monitoring/alerting for security events is configured. | NOT VERIFIED | health checks only |
| Existing disposition remains FAIL / NO-GO. | PRESERVED | `INDEPENDENT_SECURITY_REVIEW_2026-11-28.md:11,47-49`; `SECURITY_ACCEPTANCE_REPORT.md:20-24,124-133` |

## Safe development/CI verification inventory

| Area | Current state | Safe next check |
|---|---|---|
| CSRF token issuance/no-store | Present in `CsrfTokenTests.cs:21-36` | Assert no sensitive token logging. |
| CSRF unsafe-request rejection | Present in `CsrfTokenTests.cs:39-150` | Add expired token/rotated session and local reverse-proxy profile cases. |
| CSRF safe methods | Partially present | Add explicit HEAD/OPTIONS coverage where relevant. |
| Frontend CSRF behavior | Partially present in `src/api/csrf.ts:18-49` | Add unit tests for cache clear/retry and authenticated Playwright unsafe request. |
| Forwarded headers/proxy trust | Not present because config is absent | Configure trusted proxies first; then test trusted vs untrusted headers. |
| Secure cookies behind proxy | Not present as proxy test | Add local HTTPS reverse-proxy test confirming `Secure`, `HttpOnly`, `SameSite=Strict`. |
| TLS/HSTS policy | Not present | Validate config presence in dev/CI; cert chain remains production evidence. |
| Secret-store integration | Partially fail-closed | Add env/vault provider config test and startup validation. |
| Secret scanning | Present | Keep pattern scan; consider an approved second scanner as defense in depth. |
| Audit immutability | Not present | Add PostgreSQL test with a least-privilege app role proving UPDATE/DELETE denial. |
| Audit access restrictions | Partially present for general authz patterns | Add tests for any audit read/export endpoints and DB grants. |
| Monitoring/alerting | Health checks only | Add structured security event emission/redaction tests and alert-rule checks if monitoring-as-code is introduced. |

## Production evidence required

| Requirement | Exact evidence | Owner |
|---|---|---|
| CSRF origin/proxy/cookie behavior | Redacted request trace through production origin showing valid cookie plus `RequestVerificationToken` succeeds and missing/invalid token fails; proxy header policy; browser cookie attributes | Security owner; Platform/DevOps owner |
| Reverse proxy and forwarded headers | Redacted proxy config, trusted proxy/network list, header policy, proof untrusted headers are ignored, app logs with correct scheme/client IP | Platform/DevOps owner |
| Secure cookies and sessions in production | Browser `Set-Cookie` capture over HTTPS, no HTTP fallback, timeout/idle evidence | Security owner; QA owner |
| TLS chain and HTTPS/HSTS | Cert chain, protocol/cipher policy, HSTS/header config, HTTP-to-HTTPS redirect evidence, SMTP StartTLS evidence | Platform/DevOps owner |
| Secret store | Redacted provider config, no inline secrets, access audit/rotation evidence | Platform/DevOps owner; Security owner |
| Monitoring/alerting | Alert rule export, routing/on-call, sample synthetic alert, log retention/access policy | SRE/Operations owner |
| Audit immutability | DB grants, proof app role cannot UPDATE/DELETE `AuditEvents`, backup/WORM/retention config, restore/integrity evidence, admin access audit | DBA/Platform owner; Security owner |

## Explicit outcome

Production configuration is **not** verified by development tests. No confirmed exploitable endpoint authorization defect was identified in this read-only review; the open items are control gaps and missing production evidence. Final acceptance remains **FAIL for final acceptance** and production remains **NO-GO**.

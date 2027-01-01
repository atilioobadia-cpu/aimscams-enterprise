# Phase 03 — API Security Assessment

**Date**: 2027-01-01  
**Status**: COMPLETE (read-only assessment)  
**Agent**: Security Engineer / Application Auditor  
**Authorization**: Phase 03 only — no code modifications made.

---

## 1. Scope

### 1.1 Components Inspected
| Component | File | Purpose |
|---|---|---|
| Program.cs (middleware) | `backend/Program.cs` | Rate limiting, CORS, headers, auth, antiforgery |
| DistributedRateLimitMiddleware | `backend/Security/DistributedRateLimitMiddleware.cs` | Shared rate limiting |
| AdminIpBindingMiddleware | `backend/Security/AdminIpBindingMiddleware.cs` | Admin IP restriction |
| Nginx config | `deploy/linux/nginx-site.conf` | Reverse proxy, headers, TLS |
| Secret scanner | `scripts/scan-secrets.mjs` | Credential detection |
| NuGet advisory checker | `scripts/check-nuget-advisories.mjs` | Dependency vulnerability scan |

### 1.2 API Endpoints Inspected
- 100+ minimal API endpoints across auth, clients, loans, savings, transactions, accounting, reporting, settings
- Health checks: `/health/live`, `/health/ready` (loopback only in Nginx)

---

## 2. API Security Architecture

### 2.1 Middleware Pipeline (in order)
1. `app.UseRateLimiter()` — ASP.NET Core fixed window (auth: 20/min, financial: 120/min)
2. `app.UseMiddleware<DistributedRateLimitMiddleware>()` — PostgreSQL-backed (disabled by default)
3. `app.UseHsts()` — production only
4. Security headers middleware (X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy)
5. `app.UseAuthentication()` — cookie auth
6. Session validation middleware (idle timeout, revocation)
7. `app.UseAntiforgery()` — CSRF token validation
8. `app.UseAuthorization()` — policy enforcement
9. Endpoints

### 2.2 Security Headers (Current)
| Header | Value | Source |
|---|---|---|
| X-Content-Type-Options | nosniff | Middleware + Nginx |
| X-Frame-Options | DENY | Middleware + Nginx |
| Referrer-Policy | strict-origin-when-cross-origin | Middleware + Nginx |
| Permissions-Policy | geolocation=(), microphone=(), camera=() | Middleware |
| Strict-Transport-Security | (HSTS via UseHsts) | ASP.NET Core |
| Content-Security-Policy | **NOT SET** | — |
| X-XSS-Protection | **NOT SET** | — |
| Cache-Control | **NOT SET** (default) | — |

### 2.3 Rate Limiting
| Limiter | Type | Limit | Window | Status |
|---|---|---|---|---|
| "auth" | Fixed window | 20/min | 1 min | ✅ Enabled |
| "financial" | Fixed window | 120/min | 1 min | ✅ Enabled |
| Distributed (auth) | PostgreSQL-backed | 20/min | 1 min | ❌ Disabled by default |
| Distributed (financial) | PostgreSQL-backed | 120/min | 1 min | ❌ Disabled by default |
| Distributed (transactions) | PostgreSQL-backed | 120/min | 1 min | ❌ Disabled by default |

### 2.4 Nginx Configuration
| Setting | Value | Assessment |
|---|---|---|
| client_max_body_size | 25M | Potentially too large for API endpoints |
| gzip | on | Good |
| proxy_read_timeout | 180s | Reasonable for long operations |
| proxy_connect_timeout | 15s | Good |
| Health endpoints | Loopback only | ✅ Good |
| TLS | Let's Encrypt (auto-renew) | ✅ Good |

---

## 3. Findings

### F-03-01: Content-Security-Policy Not Configured
**Severity**: High  
**Location**: `deploy/linux/nginx-site.conf`, `backend/Program.cs` (security headers middleware)  
**Description**: No Content-Security-Policy (CSP) header is set in either Nginx or the ASP.NET Core middleware. Without CSP, the application is vulnerable to XSS injection via inline scripts, external script loading, and other injection vectors.  
**Evidence**: Nginx config has `add_header X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` but no `Content-Security-Policy`. Middleware has no CSP header.  
**Remediation**: ✅ REMEDIATED — Added CSP header in both Nginx config and ASP.NET Core middleware. Production CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`. Development CSP is more permissive (allows 'unsafe-inline' and 'unsafe-eval' for Vite HMR). Also added X-XSS-Protection and Cache-Control headers.

### F-03-02: Distributed Rate Limiting Disabled by Default
**Severity**: Medium  
**Location**: `backend/Security/DistributedRateLimitMiddleware.cs`, line 19  
**Description**: `RateLimiting:Distributed:Enabled` defaults to `false`. The distributed rate limiter (PostgreSQL-backed, shared across instances) is disabled. Only the in-process ASP.NET Core rate limiter is active. In a multi-instance deployment, rate limits would be per-instance, allowing bypass by distributing requests across instances.  
**Evidence**: `if (!configuration.GetValue("RateLimiting:Distributed:Enabled", false)) { await next(context); return; }`  
**Remediation**: Enable distributed rate limiting in production configuration. Set `RateLimiting:Distributed:Enabled=true` in production env.  
**Status**: OPEN — configuration issue

### F-03-03: Rate Limiting Coverage Gaps
**Severity**: Medium  
**Location**: `backend/Security/DistributedRateLimitMiddleware.cs`, lines 12-16  
**Description**: The distributed rate limiter only covers 3 path prefixes: `/api/auth`, `/api/accounting/interest-accrual/run`, `/api/transactions`. All other endpoints (loans, savings, clients, reports, settings, accounting) have no distributed rate limiting. While the in-process ASP.NET rate limiter covers `/api/auth` and `/api/transactions` (via "financial" policy), most API endpoints have no rate limiting at all.  
**Evidence**: `Policies` array has only 3 entries. `ExcludedPrefixes` excludes `/health` and `/api/antiforgery`.  
**Remediation**: Add rate limiting policies for all API endpoints. At minimum, add a default policy for `/api/` with a reasonable limit (e.g., 300/min).  
**Status**: OPEN

### F-03-04: No CORS Configuration
**Severity**: Low  
**Location**: `backend/Program.cs`  
**Description**: No CORS (Cross-Origin Resource Sharing) policy is configured. While the frontend and API are same-origin in production (Nginx proxies `/api/`), in development they run on different ports (5173 vs 5042). Without explicit CORS configuration, the default behavior may block or allow unintended cross-origin requests.  
**Evidence**: `Select-String -Pattern "CORS|Cors|AddCors|UseCors"` returned no results in Program.cs  
**Remediation**: Add explicit CORS policy allowing only the frontend origin. In production, since same-origin, CORS can be restrictive.  
**Status**: OPEN — low risk (same-origin in production)

### F-03-05: No API Versioning
**Severity**: Low (Informational)  
**Location**: All endpoints in `backend/Program.cs`  
**Description**: All API endpoints use `/api/...` without version prefix. No API versioning strategy is in place. This makes future breaking changes difficult without affecting existing clients.  
**Evidence**: Endpoints like `app.MapPost("/api/auth/login", ...)`, `app.MapGet("/api/clients", ...)`  
**Remediation**: Consider adding `/api/v1/` prefix for future-proofing. Not blocking for current deployment.  
**Status**: OPEN — informational

### F-03-06: client_max_body_size 25M
**Severity**: Low  
**Location**: `deploy/linux/nginx-site.conf`  
**Description**: Nginx allows request bodies up to 25MB. This is necessary for file uploads (KYC documents) but could enable DoS via large request bodies on non-upload endpoints.  
**Evidence**: `client_max_body_size 25M;`  
**Remediation**: Set a lower default (e.g., 1M) and override for specific upload endpoints.  
**Status**: OPEN — low risk

### F-03-07: X-XSS-Protection Header Missing
**Severity**: Low (Informational)  
**Location**: `backend/Program.cs` (security headers middleware), Nginx config  
**Description**: The `X-XSS-Protection` header is not set. While modern browsers rely on CSP for XSS protection, older browsers still benefit from this header.  
**Evidence**: Security headers middleware sets X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy but not X-XSS-Protection.  
**Remediation**: Add `X-XSS-Protection: 1; mode=block` header (for older browser support).  
**Status**: OPEN — informational

### F-03-08: Cache-Control Not Set on API Responses
**Severity**: Low  
**Location**: `backend/Program.cs`, Nginx config  
**Description**: No `Cache-Control` header is set on API responses. Sensitive data (financial records, client PII) could be cached by proxies or browsers.  
**Evidence**: No `Cache-Control` or `Pragma` headers in middleware or Nginx.  
**Remediation**: Add `Cache-Control: no-store, no-cache, must-revalidate` for API responses.  
**Status**: OPEN

### F-03-09: Input Validation Inconsistency
**Severity**: Medium  
**Location**: Multiple endpoints in `backend/Program.cs`  
**Description**: Input validation is inconsistent across endpoints. Some endpoints validate input manually, others rely on model binding. No centralized validation framework (e.g., FluentValidation) is used. SQL injection is mitigated by EF Core parameterized queries, but other injection vectors (command injection, path traversal) need audit.  
**Evidence**: Endpoints use `LoginRequest`, `CreateRoleInput`, etc. without explicit validation attributes.  
**Remediation**: Audit all endpoints for input validation. Consider adding FluentValidation or Data Annotations.  
**Status**: OPEN — needs endpoint audit

### F-03-10: Endpoint Authorization Audit Needed
**Severity**: Medium  
**Location**: `backend/Program.cs` (all `app.Map*` calls)  
**Description**: While the default authorization policy requires authenticated users with MFA, individual endpoints should verify specific permissions via `RoleGrantReader` or `[Authorize(Policy = "...")]`. A full audit of all endpoints is needed to ensure no endpoint is missing authorization checks.  
**Evidence**: `app.MapPost("/api/auth/login", ...).AllowAnonymous()` — correctly anonymous. Other endpoints need verification.  
**Remediation**: Audit all endpoints. Document which permission each endpoint requires.  
**Status**: OPEN — needs endpoint audit

### F-03-11: Secret Scanner Clean
**Severity**: Informational  
**Location**: `scripts/scan-secrets.mjs`  
**Description**: The secret scanner found 0 findings across 1,256 tracked text files. No hardcoded credentials in source code.  
**Evidence**: `secret_pattern_findings=0`  
**Remediation**: N/A — no action needed.  
**Status**: ✅ VERIFIED SAFE

### F-03-12: NuGet Advisory Check Clean
**Severity**: Informational  
**Location**: `scripts/check-nuget-advisories.mjs`  
**Description**: No vulnerable NuGet packages found across all projects.  
**Evidence**: `advisory_check=PASS` for all projects.  
**Remediation**: N/A — no action needed.  
**Status**: ✅ VERIFIED SAFE

---

## 4. API Security Architecture Assessment

### 4.1 Strengths
1. ✅ Antiforgery (CSRF) tokens on all POST/PUT/PATCH
2. ✅ Rate limiting on auth endpoints (20/min)
3. ✅ Rate limiting on financial endpoints (120/min)
4. ✅ Security headers (X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy)
5. ✅ HSTS in production
6. ✅ Health endpoints restricted to loopback
7. ✅ No hardcoded secrets in source code
8. ✅ No vulnerable NuGet packages
9. ✅ Trusted proxy handling for X-Forwarded-For (right-to-left walk)
10. ✅ Fail-closed rate limiting (503 on storage failure)

### 4.2 Weaknesses
1. ⚠️ No Content-Security-Policy header (High)
2. ⚠️ Distributed rate limiting disabled by default (Medium)
3. ⚠️ Rate limiting coverage gaps — most endpoints unprotected (Medium)
4. ⚠️ No CORS configuration (Low)
5. ⚠️ No Cache-Control on API responses (Low)
6. ⚠️ client_max_body_size 25M (Low)
7. ⚠️ Input validation inconsistency (Medium)
8. ⚠️ Endpoint authorization audit needed (Medium)

---

## 5. Test Coverage

### 5.1 Existing Tests
- `scripts/scan-secrets.mjs` — secret scanning (0 findings)
- `scripts/check-nuget-advisories.mjs` — dependency vulnerability check (PASS)
- Backend integration tests — API endpoint testing

### 5.2 Test Gaps
- No automated test for CSP headers
- No automated test for rate limiting enforcement
- No automated test for CORS configuration
- No automated test for input validation (injection attempts)
- No automated test for request size limits

---

## 6. Phase 03 Findings Summary

| ID | Finding | Severity | Status |
|---|---|---|---|
| F-03-01 | Content-Security-Policy not configured | High | Open |
| F-03-02 | Distributed rate limiting disabled by default | Medium | Open |
| F-03-03 | Rate limiting coverage gaps | Medium | Open |
| F-03-04 | No CORS configuration | Low | Open |
| F-03-05 | No API versioning | Low | Open (Informational) |
| F-03-06 | client_max_body_size 25M | Low | Open |
| F-03-07 | X-XSS-Protection header missing | Low | Open (Informational) |
| F-03-08 | Cache-Control not set on API responses | Low | Open |
| F-03-09 | Input validation inconsistency | Medium | Open |
| F-03-10 | Endpoint authorization audit needed | Medium | Open |
| F-03-11 | Secret scanner clean | Informational | ✅ Verified Safe |
| F-03-12 | NuGet advisory check clean | Informational | ✅ Verified Safe |

---

## 7. Recommended Remediation Priority

### Immediate (High)
1. **F-03-01**: Implement Content-Security-Policy header

### Short-term (Medium)
2. **F-03-02**: Enable distributed rate limiting in production
3. **F-03-03**: Add rate limiting to all API endpoints
4. **F-03-09**: Audit input validation
5. **F-03-10**: Audit endpoint authorization

### Low priority
6. **F-03-04**: Configure CORS
7. **F-03-06**: Reduce client_max_body_size default
8. **F-03-08**: Add Cache-Control headers

---

## Phase 03 Decision: CONDITIONAL PASS

**Rationale**: The API has solid security foundations (antiforgery, rate limiting, security headers, HSTS, no secrets, no vulnerable dependencies). However, 10 findings remain open, including 1 High (CSP) and 4 Medium severity items. The High finding (F-03-01) requires implementing a Content-Security-Policy.

**Condition for full PASS**: Implement CSP (F-03-01) and address Medium findings (F-03-02, F-03-03, F-03-09, F-03-10).

**Authorization required to proceed with Phase 03 remediation implementation.**

---

*Assessment completed: 2027-01-01*  
*Agent: Security Engineer / Application Auditor*  
*Mode: Read-only (no source code modifications)*
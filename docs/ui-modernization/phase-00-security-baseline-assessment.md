# Phase 00 — Initial Architecture and Security Baseline Assessment

**Date**: 2027-01-01  
**Status**: COMPLETE (read-only assessment)  
**Agent**: Security Engineer / Application Auditor  
**Authorization**: Phase 00 only — no code modifications made.

---

## 1. Scope

### 1.1 Repository Inspected
- **Path**: `C:\Users\atili\aimscams-enterprise`
- **Branch**: `codex/aimscams-ui-redesign`
- **Latest commit**: `0eebeb7` — "feat(ui): Phase A borderless side popups, full toast coverage & system-wide smooth motion"
- **Total commits**: 100+ on this branch

### 1.2 Technology Stack
| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, shadcn/ui, Tailwind CSS 3.4.17 |
| Backend | ASP.NET Core 10, EF Core 10, Npgsql 10.0.3 |
| Database | PostgreSQL 17 |
| Auth | ASP.NET Core Identity, Cookie-based, OTP via email (SMTP) |
| Testing | Playwright (42 spec files), xUnit (backend tests) |
| Deployment | Ubuntu 24.04, Nginx, systemd, Let's Encrypt TLS |

### 1.3 Project Structure
```
backend/          — ASP.NET Core API (Access, Accounting, Clients, Loans, Savings, Transactions, Reporting, Settings, Security, etc.)
backend.tests/    — xUnit integration tests (585+ tests)
backend.*.integration/ — 5 integration test projects (Bootstrap, Reporting, Transaction, Accrual, DashboardDefaults)
src/              — React frontend (40+ page components, shared UI, tokens)
deploy/linux/     — Ubuntu 24.04 deployment pack
tests/            — 42 Playwright E2E spec files
docs/             — UI modernization plans, evidence logs
```

---

## 2. Architecture Overview

### 2.1 Backend Entry Point (`backend/Program.cs`)
- **~6,000+ lines** — monolithic Program.cs with all minimal API endpoints
- **Service registration**: 80+ scoped services (LoanService, TransactionPostingService, ClientService, etc.)
- **Middleware pipeline**: Rate limiting → Distributed rate limiting → HSTS (prod) → Security headers → Authentication → Session validation → Antiforgery → Authorization → Endpoints
- **Health checks**: Database connectivity + email configuration

### 2.2 Authentication Flow
1. `POST /api/auth/login` → `LoginService.StartAsync()` → validates credentials
2. If `SkipSignInOtp=false` (production): Returns `challengeId` → user must verify OTP via `/api/auth/verify-otp`
3. If `SkipSignInOtp=true` (dev only): Issues session immediately
4. Cookie: HttpOnly, Secure (prod), SameSite=Strict, sliding expiration (StaffSession.InactivityLimit)
5. Session tracking: `StaffSession` entity with idle timeout, revocation, last-seen tracking

### 2.3 Authorization Model
- **Role-based**: ASP.NET Core Identity roles (Admin, etc.)
- **Permission-based**: `RoleAccessGrant` entities with permission strings (e.g., "loans.approve", "transactions.create")
- **Branch-scoped**: Users have branch access grants (`UserBranchAccess`)
- **Institution-scoped**: All data filtered by `InstitutionId`
- **Field-level**: `FieldPermissionService` for column-level access control

### 2.4 Database
- **PostgreSQL 17** via Npgsql + EF Core
- **87 tables** (87 migrations applied)
- **Key tables**: AspNetUsers, AspNetRoles, RoleAccessGrants, Branches, Clients, LoanAccounts, SavingsAccounts, JournalEntries, JournalLines, FinancialTransactions, etc.
- **No foreign key constraints** on InstitutionId (checked — InstitutionId is not FK in AspNetUsers)
- **Check constraints**: CK_Branch_Institution, CK_Branch_InstitutionWide

### 2.5 Financial Controls
- **Double-entry accounting**: Journal entries with debit/credit lines
- **Transaction posting**: `TransactionPostingService` handles deposits, withdrawals, disbursements, repayments
- **Reconciliation**: Bank reconciliation, teller reconciliation, inter-branch reconciliation
- **Rate limiting**: "auth" (20/min), "financial" (120/min) fixed window limiters + distributed rate limiting

---

## 3. Security Controls Identified

### 3.1 Authentication Security
| Control | Implementation | Location |
|---|---|---|
| Password hashing | ASP.NET Core Identity (PBKDF2) | `UserManager<StaffUser>` |
| OTP via email | SMTP, 6-digit code, time-limited | `OtpVerificationService`, `EmailChallengeVerifier` |
| Session idle timeout | `StaffSession.InactivityLimit` with sliding expiration | `AuthenticationSessionService` |
| Session revocation | `session.Revoke()` on logout/expiry | `StaffSession` |
| Account lockout | `LockoutEnabled = true` on StaffUser | `FirstAdministrator.CreateAsync` |
| CSRF protection | Antiforgery tokens (`RequestVerificationToken` header) | `app.UseAntiforgery()` |
| Rate limiting (auth) | 20 requests/minute fixed window | `RateLimiter` "auth" policy |
| Secure cookies | HttpOnly, Secure (prod), SameSite=Strict | Cookie auth options |
| DataProtection | DPAPI (Windows), file-based (Linux) | `AddDataProtection()` |

### 3.2 Authorization Security
| Control | Implementation |
|---|---|
| Role-based access | ASP.NET Core Identity roles |
| Permission grants | `RoleAccessGrant` with permission strings |
| Branch scoping | `UserBranchAccess` + `ClientBranchScopeService` |
| Institution isolation | `InstitutionId` filter on all queries |
| Field-level permissions | `FieldPermissionService` |
| Admin IP binding | `AdminIpBindingMiddleware` (configurable allowlist) |
| Middleware | `DistributedRateLimitMiddleware` (rate limiting) |

### 3.3 API Security
| Control | Implementation |
|---|---|
| Rate limiting | Fixed window (auth: 20/min, financial: 120/min) + distributed |
| Antiforgery | CSRF tokens on POST/PUT/PATCH |
| Security headers | X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy |
| HSTS | Enabled in production |
| Health checks | Restricted to loopback in Nginx |
| AllowedHosts | Configurable (currently `*` in dev, should be domain in prod) |

### 3.4 Database Security
| Control | Implementation |
|---|---|
| Parameterized queries | EF Core LINQ + `ExecuteSqlRaw` with parameters |
| Role separation | `aimscams_app` (runtime, no DDL) + `aimscams_migrator` (DDL) |
| Connection string | Stored in env file (mode 0600) |
| Backup | Daily `pg_dump` via systemd timer, verified with `pg_restore --list` |

### 3.5 Frontend Security
| Control | Implementation |
|---|---|
| XSS prevention | React JSX (auto-escaping) |
| CSRF | Antiforgery tokens in headers |
| Secrets | No secrets in frontend code (env vars only) |
| CSP | Not explicitly configured (Nginx headers only) |
| Dependency scanning | `npm audit` in CI |

---

## 4. Potential Attack Surface

### 4.1 Entry Points
| Entry Point | Type | Auth Required |
|---|---|---|
| `/api/auth/login` | POST (JSON) | No (rate limited) |
| `/api/auth/verify-otp` | POST (JSON) | No (rate limited) |
| `/api/auth/logout` | POST | Yes |
| `/api/auth/password-reset/*` | POST | No (rate limited) |
| `/api/clients/*` | CRUD | Yes + permissions |
| `/api/loans/*` | CRUD | Yes + permissions |
| `/api/savings/*` | CRUD | Yes + permissions |
| `/api/transactions/*` | CRUD | Yes + permissions |
| `/api/accounting/*` | CRUD | Yes + permissions |
| `/api/reports/*` | GET | Yes + permissions |
| `/api/settings/*` | CRUD | Yes + admin permissions |
| `/health/live`, `/health/ready` | GET | Loopback only (Nginx) |
| Frontend SPA | GET | Session cookie |

### 4.2 External Integrations
| Integration | Type | Risk |
|---|---|---|
| SMTP (email OTP) | Outbound | Credential in env file |
| Mobile money (M-Pesa, TigoPesa, Airtel) | Outbound + webhooks | API keys in config, webhook signature verification |
| PostgreSQL | Internal | Connection string in env file |
| File uploads (KYC documents) | Inbound | File type/size validation needed |

### 4.3 Sensitive Data Flows
| Data Type | Storage | Protection |
|---|---|---|
| Passwords | ASP.NET Identity (hashed) | PBKDF2 |
| OTP codes | Database (EmailChallenges) | Time-limited, single-use |
| Session tokens | Cookie (HttpOnly, Secure, SameSite) | Server-side session tracking |
| Client PII (NIN, TIN, phone, email) | Database (JSON in profileJson) | Institution-scoped access |
| Financial data | Database (minor units) | Transaction atomicity |
| API keys (mobile money) | Configuration | Env file (mode 0600) |

---

## 5. Initial Findings Summary

### 5.1 Architecture Observations
1. **Monolithic Program.cs** (~6,000+ lines) — all endpoints in one file. Hard to audit, but functional.
2. **No separate API versioning** — all endpoints at `/api/...` without version prefix.
3. **Hosted services** (schedulers) run in-process — arrears classification, interest accrual, backup, regulatory reporting.
4. **Mobile money integration** uses `HttpClient` with API keys from config — webhook signature verification needed.
5. **File uploads** (KYC documents) stored in database as byte arrays — size limits should be verified.

### 5.2 Security Configuration Observations
1. **CSP not configured** — no Content-Security-Policy header in Nginx or middleware.
2. **HSTS** enabled in production (good).
3. **Security headers** present but minimal (no CSP, no X-XSS-Protection).
4. **AllowedHosts** currently `*` in production env (should be restricted to domain).
5. **DataProtection keys** stored unencrypted on disk (warning in logs).
6. **AdminIpAllowList** is empty — admin endpoints accessible from any IP.
7. **SkipSignInOtp** correctly set to `false` in production.

### 5.3 Authentication Observations
1. **OTP delivery** depends on SMTP — if SMTP fails, users can't sign in (no fallback).
2. **Password reset** uses ASP.NET Identity token providers — standard implementation.
3. **Session tracking** uses database-backed sessions with idle timeout — good.
4. **First administrator provisioning** restricted to development mode — production admin must be created via `--provision-first-administrator` with `ASPNETCORE_ENVIRONMENT=Development` (security concern: this bypasses the production restriction).
5. **EmailConfirmed** set to `true` during bootstrap provisioning — skips email verification for admin.

### 5.4 Authorization Observations
1. **Permission strings** are hardcoded in `FirstAdministrator.CreateAsync` — 40+ permissions granted to Admin role.
2. **No role hierarchy** — permissions are flat grants, no inheritance.
3. **Branch scoping** enforced via `ClientBranchScopeService` and `UserBranchAccess` — needs verification that all endpoints respect it.
4. **Institution isolation** — `InstitutionId` filter applied in most queries, but needs audit for completeness.

### 5.5 Database Observations
1. **No FK constraint** on `InstitutionId` in `AspNetUsers` — relies on application-level enforcement.
2. **JSON storage** for client profiles (`profileJson`) — potential for injection if not properly validated.
3. **Minor units** for money — good practice, prevents floating-point errors.
4. **Audit trail** — `AuditEvents` table exists for tracking actions.
5. **Soft delete** — not consistently applied (some entities have `IsDisabled`, others don't).

### 5.6 Frontend Observations
1. **React JSX** auto-escapes output — XSS prevention is good.
2. **Antiforgery tokens** sent via `RequestVerificationToken` header — CSRF protection.
3. **No CSP** in frontend or Nginx — potential for inline script injection.
4. **Client-side routing** — all routes handled by React Router, no server-side rendering.
5. **Sensitive data** — client PII displayed in UI (names, NIN, TIN) — ensure proper access control.

---

## 6. Test Infrastructure

### 6.1 Backend Tests
- **585+ xUnit tests** in `backend.tests/`
- **5 integration test projects**: Bootstrap, Reporting, Transaction, Accrual, DashboardDefaults
- **Test database**: PostgreSQL (port 5432 in CI, 55440 in dev)

### 6.2 Frontend Tests
- **42 Playwright spec files** in `tests/`
- **Projects**: Desktop (Chrome) + Mobile (320x720)
- **Global setup**: Warms dev server by visiting key routes

### 6.3 CI/CD
- **GitHub Actions**: `.github/workflows/ci.yml`
- **Frontend**: lint, build, audit, Playwright tests
- **Backend**: format check, xUnit tests, integration tests (Bootstrap, Reporting, Transaction, Accrual, DashboardDefaults)

---

## 7. Deployment Architecture

### 7.1 Production (Ubuntu 24.04 VPS)
- **Nginx**: Reverse proxy, serves static frontend, proxies `/api/` to `127.0.0.1:5043`
- **systemd**: `aimscams-api.service` (auto-restart)
- **PostgreSQL 17**: Tuned for 8GB RAM
- **TLS**: Let's Encrypt (auto-renewal via certbot.timer)
- **Backups**: Daily `pg_dump` at 02:30, 30-day retention

### 7.2 Security Configuration
- **CookieSecurePolicy**: Always (production)
- **SkipSignInOtp**: false (production)
- **AllowedHosts**: `cams.mfsl.co.tz` (restricted)
- **AdminIpAllowList**: Empty (admin endpoints accessible from any IP)
- **DataProtection**: File-based, unencrypted (warning in logs)

---

## 8. Initial Risk Assessment

### High Risk
1. **CSP not configured** — no Content-Security-Policy header
2. **Admin IP allowlist empty** — admin endpoints accessible from any IP
3. **DataProtection keys unencrypted** — keys stored in plaintext on disk
4. **First admin provisioning bypasses production restriction** — requires `ASPNETCORE_ENVIRONMENT=Development`

### Medium Risk
5. **No FK constraint on InstitutionId** — relies on application-level enforcement
6. **JSON profile storage** — potential for injection if not validated
7. **No role hierarchy** — flat permission model, no inheritance
8. **Mobile money webhook verification** — needs audit of signature validation
9. **File upload validation** — KYC document upload needs type/size checks

### Low Risk
10. **OTP delivery dependency on SMTP** — no fallback if SMTP fails
11. **Session idle timeout** — configured but needs verification of enforcement
12. **Soft delete inconsistency** — some entities lack `IsDisabled` flag

---

## 9. Recommended Phase Priorities

Based on the initial assessment, the highest-priority areas for Phase 01+ are:

1. **Phase 01 (Authentication)**: OTP delivery reliability, session management, password policy, account recovery
2. **Phase 02 (Authorization)**: Branch scoping verification, institution isolation audit, IDOR testing, admin access controls
3. **Phase 03 (API Security)**: CSP implementation, rate limiting verification, input validation audit
4. **Phase 04 (Database Security)**: SQL injection audit, FK constraints, data encryption at rest

---

## 10. Evidence References

| Reference | Location |
|---|---|
| Program.cs | `backend/Program.cs` (6,000+ lines) |
| EnterpriseDbContext | `backend/EnterpriseDbContext.cs` |
| FirstAdministrator | `backend/Access/FirstAdministrator.cs` |
| LoginService | `backend/Access/LoginService.cs` |
| TransactionPostingService | `backend/Transactions/TransactionPostingService.cs` |
| ClientService | `backend/Access/ClientService.cs` |
| DashboardReports | `backend/Reporting/DashboardReports.cs` |
| Nginx config | `deploy/linux/nginx-site.conf` |
| CI workflow | `.github/workflows/ci.yml` |
| CONSTRAINTS.md | `CONSTRAINTS.md` |
| AGENTS.md | `AGENTS.md` |

---

## Phase 00 Decision: PASS

**Rationale**: The initial assessment is complete. The repository, architecture, attack surface, security controls, and test infrastructure have been inspected and documented. No code modifications were made. All findings are documented with evidence references.

**Outstanding items for Phase 01+**:
- 12 risk items identified (4 High, 5 Medium, 3 Low)
- CSP implementation needed
- Admin IP allowlist needs configuration
- DataProtection key encryption needed
- Mobile money webhook verification needs audit

**Authorization required to proceed to Phase 01 (Authentication Security).**

---

*Assessment completed: 2027-01-01*  
*Agent: Security Engineer / Application Auditor*  
*Mode: Read-only (no source code modifications)*
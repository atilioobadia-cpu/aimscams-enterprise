# AIMSCAMS Enterprise — MFI/SACCO Power Roadmap

Source recommendations captured 2026-12-24. This is a planning document only; it does
not change code. Each item is tagged with current status based on repo evidence.

Status legend:
- `DONE` — implemented and verified
- `PARTIAL` — scaffolding or partial implementation exists
- `NOT STARTED` — no implementation
- `BLOCKED` — requires owner decision / external credentials / credentials

Priority legend (from "Priority for immediate impact"):
- `P1` immediate, `P2` high, `P3` medium, `P4` later

---

## 1. Security & access control

| # | Item | Status | Priority | Notes |
|---|------|--------|----------|-------|
| 1.1 | Two-factor authentication (email OTP) | PARTIAL | P1 | Production config template + enablement guide added (`backend/appsettings.Production.json`, `docs/configuration/2fa-production-enablement.md`). Remaining: owner must set real `VerifierKey` + SMTP secrets in production secret store. |
| 1.2 | Session timeout & auto-lock | DONE | P2 | `useSessionState` + idle timeout already wired. |
| 1.3 | IP/device binding for admin access | PARTIAL | P3 | Middleware added (`backend/Security/AdminIpBindingMiddleware.cs`) with IP/CIDR allow-list, trusted-proxy handling, admin path/role gating. Device fingerprinting not implemented. Config in `appsettings.Production.json`. |
| 1.4 | Audit trail completeness (before/after, IP) | PARTIAL | P1 | Assessment doc added (`docs/configuration/audit-trail-completeness-assessment.md`). Gaps: no IP capture, no before/after values, coverage unverified. Enhancement plan (Phase A IP, Phase B before/after, Phase C coverage) documented. |
| 1.5 | Role-based field-level permissions | PARTIAL | P3 | `FieldPermissionService` added with wildcard field/action grants; interest rate create/update gated on `field:interest-rate:write`. Pattern documented. |

## 2. Financial integrity

| # | Item | Status | Priority | Notes |
|---|------|--------|----------|-------|
| 2.1 | Double-entry enforcement at API level | PARTIAL | P2 | Journal contracts enforced via migration; verify reject-unbalanced at submit. |
| 2.2 | Maker-checker workflow | DONE | P2 | Submit-for-approval pattern exists. |
| 2.3 | Reconciliation dashboards (auto-match) | PARTIAL | P3 | Bank reconciliation entities exist; auto-matching TBD. |
| 2.4 | Interest accrual automation (scheduled) | PARTIAL | P2 | Accrual posting settings + scheduler exist; verify end-to-end. |
| 2.5 | Loan provisioning / NPA classification | PARTIAL | P3 | Provisioning rules exist; NPA classification thresholds now configurable (Watch/Substandard/Doubtful days via config). |

## 3. MFI/SACCO-specific features

| # | Item | Status | Priority | Notes |
|---|------|--------|----------|-------|
| 3.1 | Mobile money integration (M-Pesa/Tigo/Airtel) | PARTIAL | P1 | Provider abstraction added (`backend/MobileMoney/`: `IMobileMoneyProvider`, models, `StubMobileMoneyProvider` fail-closed, registered in DI). Real adapters pending provider credentials/sandbox. |
| 3.2 | SMS/WhatsApp notifications | BLOCKED | P1 | No SMS provider/sender ID; email only. Owner decision required (A-05). |
| 3.3 | Member self-service portal | PARTIAL | P1 | Member balance inquiry endpoint added (`/api/members/{id}/balance`). Full portal (member auth + UI) still TBD. |
| 3.4 | Group lending (joint liability) | PARTIAL | P3 | Member groups exist. Joint-liability loan linkage requires a migration, but the model/DB have pre-existing drift (pending unmigrated changes). Blocked until a clean migration pass. |
| 3.5 | Savings products (compulsory/voluntary/fixed/term) | PARTIAL | P3 | Savings products exist; type validation now enforces known types (Savings/Compulsory/Voluntary/Fixed Deposit/Term Deposit). |
| 3.6 | Share capital management (issuance/dividends/transfer) | PARTIAL | P3 | Share accounts + purchase + transaction history added. Dividends and transfers TBD. |
| 3.7 | Insurance integration (loan protection) | NOT STARTED | P4 | No insurance entities. |
| 3.8 | Collateral management (registration/valuation/release) | PARTIAL | P3 | Collateral registration, release, delete exist; valuation update endpoint added. Insurance tracking TBD (needs migration). |

## 4. Operational efficiency

| # | Item | Status | Priority | Notes |
|---|------|--------|----------|-------|
| 4.1 | Offline capability (teller sync) | NOT STARTED | P4 | No offline queue/sync. |
| 4.2 | Bulk operations (batch import) | PARTIAL | P3 | Transaction + bank-statement import exist; bulk member import endpoint added (`/api/clients/bulk`). |
| 4.3 | Report scheduling (auto-generate + email) | NOT STARTED | P4 | No scheduler for reports. |
| 4.4 | Document management (KYC/loan docs) | PARTIAL | P3 | Loan application + collateral documents with versioning/integrity exist. KYC document storage TBD (needs migration). |
| 4.5 | Multi-branch support | DONE | P2 | Branch context + isolation exists. |
| 4.6 | Multi-currency / forex | NOT STARTED | P4 | Single currency (TSh) only. |

## 5. Data & analytics

| # | Item | Status | Priority | Notes |
|---|------|--------|----------|-------|
| 5.1 | Real-time dashboards (PAR, collection, growth) | PARTIAL | P2 | Comprehensive dashboard endpoints exist; live push (SignalR) TBD. |
| 5.2 | Predictive analytics (default/churn/demand) | NOT STARTED | P4 | No ML models. |
| 5.3 | Automated regulatory reporting (MSP scheduling) | PARTIAL | P2 | Scheduler scaffold added (`RegulatoryReportSchedulerHostedService`, `RegulatoryReportGenerationService`, options). Disabled by default. Email delivery gated on SMTP (A-05). |
| 5.4 | Data export (Excel/PDF/CSV) | PARTIAL | P3 | CSV template/import exists; full report export TBD. |

## 6. Compliance & governance

| # | Item | Status | Priority | Notes |
|---|------|--------|----------|-------|
| 6.1 | AML/KYC compliance (PEP screening, monitoring) | PARTIAL | P3 | `AmlKycService` added (PEP screening, KYC status, transaction monitoring) with screening endpoint. Production needs real PEP/sanctions provider. |
| 6.2 | Regulatory compliance (BOT/coop registrar/tax) | PARTIAL | P3 | MSP reports exist; tax/registrar TBD. |
| 6.3 | Internal audit module | NOT STARTED | P4 | No audit review module. |
| 6.4 | Data protection (encryption, PII masking) | PARTIAL | P3 | Encryption at rest TBD; PII masking TBD. |

## 7. Technical hardening

| # | Item | Status | Priority | Notes |
|---|------|--------|----------|-------|
| 7.1 | API rate limiting (tune thresholds) | PARTIAL | P3 | DistributedRateLimitMiddleware exists; tune. |
| 7.2 | Input validation (server-side) | PARTIAL | P2 | Partial; audit all endpoints. |
| 7.3 | SQL injection prevention | DONE | P2 | EF Core parameterized queries. |
| 7.4 | XSS prevention | DONE | P2 | React handles most. |
| 7.5 | CSRF protection | PARTIAL | P2 | Antiforgery exists; verify over HTTP dev. |
| 7.6 | Database backups (automated, PITR) | PARTIAL | P3 | Backup execution records exist; automation TBD. |
| 7.7 | Disaster recovery (RTO/RPO) | PARTIAL | P4 | DR plan documented (`docs/configuration/disaster-recovery-plan.md`) with RTO 4h/RPO 15min. Implementation TBD. |

---

## Immediate impact priority order (from source)

1. Mobile money integration (M-Pesa deposits/repayments) — 3.1
2. SMS notifications (overdue reminders, payment confirmations) — 3.2 (BLOCKED on owner decision)
3. 2FA for staff login — 1.1
4. Session timeout enforcement — 1.2 (DONE)
5. Audit trail completeness — 1.4
6. Member self-service portal (basic balance + payment) — 3.3
7. Automated regulatory reporting (MSP scheduling) — 5.3

---

## Recommended next implementation (pick one)

- **3.1 Mobile money adapter** (highest impact, PARTIAL → needs provider API integration)
- **1.1 2FA production enablement** (lowest effort, config + VerifierKey)
- **1.4 Audit trail completeness audit** (verification task, no new features)
- **3.3 Member self-service portal (basic)** (new feature, moderate effort)

Owner decisions still required before some items can proceed:
- SMS provider + sender ID (3.2)
- Mobile money provider credentials + sandbox access (3.1)
- VerifierKey secret for 2FA (1.1)
- SMTP host/credentials for email delivery (already A-05)
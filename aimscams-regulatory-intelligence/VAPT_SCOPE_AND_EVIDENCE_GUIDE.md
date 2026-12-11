# VAPT Scope and Evidence Guide

**Date:** 2026-12-05

## Scope

### Web application
- All frontend routes and pages.
- Authentication flows (login, OTP, MFA, password reset).
- Session management and idle timeout.
- CSRF protection.
- XSS and injection vectors.

### API
- All REST endpoints (transaction, accounting, savings, loans, accrual, settings, monitoring, backup).
- Authorization and branch isolation.
- Rate limiting (in-memory + distributed).
- Input validation and sanitization.

### Financial transaction security
- Maker-checker enforcement.
- Idempotency and duplicate prevention.
- Concurrent posting protection.
- Balanced journal verification.
- Reversal controls.
- Audit trail integrity.

### Infrastructure
- Backup and restore procedures.
- Secret storage (DPAPI).
- Database access controls.
- Health endpoints.

## Required evidence
- Signed scope document.
- Assessment report with severity-ranked findings.
- Remediation evidence.
- Retest report.
- Formal security acceptance.

**Status:** USER ACTION REQUIRED — Security lead to engage external firm.
EOF
echo done
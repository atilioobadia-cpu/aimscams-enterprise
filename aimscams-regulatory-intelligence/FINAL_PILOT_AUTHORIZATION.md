# Final Pilot Authorization

**Date:** 2026-12-05
**Phase:** 6
**Decision owner:** System owner (AIMSCams)

## 1. Decision

# CONDITIONAL GO - controlled single-institution pilot
# NO-GO - unrestricted general production

## 2. Basis

- Application-level accrual, scheduling, and security-header gaps are implemented and independently verified against PostgreSQL.
- Backup and isolated restore are verified.
- 303 backend tests pass; 9 real-PostgreSQL accrual scenarios pass.
- Manual accrual end-to-end verified; automated accrual verified but requires Finance configuration before non-blocked runs.
- Security headers, HSTS, and SkipSignInOtp production guard implemented; edge TLS and VAPT remain external.
- TCDC templates and distributed rate limiting remain external.

## 3. Controlled pilot conditions (must all hold)

1. Single institution, single branch set; no multi-tenant use.
2. Pilot data only (synthetic or consented); no production member data.
3. `InterestAccrual:Enabled=false`; accrual via manual `ACCRUE_INTEREST` path only.
4. Penalties, overpayment refunds, restructuring disabled.
5. Edge TLS terminates before credentials leave the host.
6. Daily verified backups with a named reviewer of `backup-status.json`.
7. Daily reconciliation sign-off before day close.
8. Incident contact and rollback owner named before go-live.

## 4. Blockers for unrestricted production

Finance accrual configuration, off-site encrypted backups, WAL/PITR, TCDC templates, VAPT, distributed rate limiting, centralized monitoring.

## 5. Sign-off

| Role | Responsibility | Signature | Date |
|---|---|---|---|
| System owner | Accepts pilot scope and residual risk | | |
| Finance lead | Approves accrual ledgers; owns reconciliation | | |
| Compliance lead | Owns TCDC/BOT filing readiness | | |
| DevOps lead | Owns backup, DR, TLS, monitoring | | |
| Security lead | Owns VAPT and security acceptance | | |

## 6. Bottom line

Ship a narrow, supervised pilot now under the conditions above. Do not scale to unrestricted production until the external blockers in section 4 are closed and verified.

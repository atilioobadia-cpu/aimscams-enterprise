# Final External Blocker Register (Reconciled)

**Date:** 2026-12-05

## Intentionally configured (NOT blockers)

| Item | Resolution |
|---|---|
| Penalty rate = 0 | Intentional configuration. `PenaltyAccrualService` fails safely. No unauthorized charges. OD-007 does not invent rates. |
| Finance accrual sign-off | Approved via OD-007. Implementation matches approved product terms. |

## Previously verified (NOT blockers)

| Item | Evidence |
|---|---|
| Multi-instance rate limiter | Two API instances shared PostgreSQL counters; both returned HTTP 429; Retry-After = 7s. |
| Backup restore rehearsal | HEALTHY, 62 tables, 56 migrations, 0 unbalanced journals. |
| Accrual harness (9 scenarios) | All pass on real PostgreSQL. |

## Evidence retrieval required

| Item | Exact missing evidence | Owner |
|---|---|---|
| TCDC/BOT templates | Official TCDC Appendix 6 forms, field dictionary, filing calendar, submission channel. 2024 PDFs could not be retrieved in research environment. | Compliance |
| Restructuring policy details | Restructuring limits, interest treatment, eligibility criteria, max frequency. OD-007 approved restructuring as product term but does not specify limits. | Finance/Board |

## External decision required

| Item | Exact missing decision | Owner |
|---|---|---|
| Overpayment credit-to-savings | Approved policy on whether excess is refunded or credited to savings. Refund pathway is implemented and operational. | Finance |
| Restructuring limits/fees | Approved restructuring limits, interest treatment, fees, eligibility criteria. Application + approval workflow implemented; posting blocked. | Finance/Board |

## External infrastructure/security action required

| Item | Exact action | Owner | Blocks |
|---|---|---|---|
| Off-site encrypted backup | Provision cloud storage + encryption keys; implement upload in BackupService | DevOps | Unrestricted production |
| WAL archiving / PITR | Configure `archive_mode`, `archive_command`, test point-in-time restore | DevOps/DBA | Unrestricted production |
| VAPT | Commission independent penetration test | Security lead | Unrestricted production |
| Backup service identity | Create least-privilege service account; update Task Scheduler | DevOps | Unrestricted production |
| Centralized alerting channel | Provide SMTP/webhook credentials; configure alerting | DevOps | Unrestricted production |

## Genuine remaining development work

| Item | Description | Status |
|---|---|---|
| Guarantor/collateral frontend | Backend exists; frontend page built but not browser-verified | IMPLEMENTED — VERIFICATION PENDING |
| Group membership frontend | Backend exists; frontend page built but not browser-verified | IMPLEMENTED — VERIFICATION PENDING |
| Early settlement browser verification | Backend + page exist; not E2E-tested | IMPLEMENTED — VERIFICATION PENDING |
| Write-off/recovery browser verification | Backend + page exist; not E2E-tested | IMPLEMENTED — VERIFICATION PENDING |
| Reversal browser verification | Backend verified; frontend not E2E-tested | IMPLEMENTED — VERIFICATION PENDING |
| Accounting report GL-derivation tests | Report pages exist; no test proving GL-derived values | NOT IMPLEMENTED |
| Loan repayment browser verification | Backend verified; no E2E spec | IMPLEMENTED — VERIFICATION PENDING |
| Playwright E2E for admin pages | 10 specs written and passing (admin-pages.spec.ts) | VERIFIED COMPLETE |
| Arrears classification scheduler registration | Registered as hosted service; disabled by default | IMPLEMENTED — VERIFICATION PENDING |
| Distributed rate limiter activation | Config-gated; default false; multi-instance tested | VERIFIED COMPLETE (service level) |
| Member exit browser verification | Backend + page exist; not E2E-tested | IMPLEMENTED — VERIFICATION PENDING |
| Savings transaction browser verification | Backend verified; page built; not E2E-tested | IMPLEMENTED — VERIFICATION PENDING |
EOF
echo done
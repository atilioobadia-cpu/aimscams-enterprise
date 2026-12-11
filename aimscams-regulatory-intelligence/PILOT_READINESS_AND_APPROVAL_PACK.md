# Pilot Readiness and Approval Pack

**Date:** 2026-12-05

## Decision
CONDITIONAL GO — controlled single-institution pilot.
NO-GO — unrestricted general production.

## Evidence references (existing deliverables)
1. `PHASE5_IMPLEMENTATION_REPORT.md` — Phase 5 implementation.
2. `ACCRUAL_ENGINE_IMPLEMENTATION.md` — accrual engine details.
3. `SCHEDULER_VERIFICATION.md` — scheduler verification.
4. `BACKUP_DISASTER_RECOVERY_IMPLEMENTATION.md` — backup/DR.
5. `SECURITY_HARDENING_REPORT.md` — security hardening.
6. `REGULATORY_DEPENDENCY_STATUS.md` — regulatory dependencies.
7. `UPDATED_PRODUCTION_DEPLOYMENT_READINESS.md` — updated readiness.
8. `PHASE6_INDEPENDENT_VERIFICATION.md` — independent verification.
9. `FINANCE_ACCRUAL_ACCEPTANCE.md` — Finance accrual acceptance.
10. `DISASTER_RECOVERY_ACCEPTANCE.md` — DR acceptance.
11. `SECURITY_ACCEPTANCE.md` — security acceptance.
12. `OPERATIONAL_PILOT_ACCEPTANCE.md` — operational acceptance.
13. `REGULATORY_REPORTING_ACCEPTANCE.md` — regulatory reporting.
14. `FINAL_PILOT_AUTHORIZATION.md` — pilot authorization.
15. `FINAL_OPERATIONAL_ACCEPTANCE_REPORT.md` — final acceptance.
16. `FINAL_OPERATIONAL_EVIDENCE_MATRIX.md` — evidence matrix.
17. `FINAL_EXTERNAL_BLOCKER_REGISTER.md` — external blockers.
18. `FINAL_USER_ACTION_GUIDE.md` — user action guide.
19. `VAPT_SCOPE_AND_EVIDENCE_GUIDE.md` — VAPT scope.
20. `CENTRALIZED_ALERTING_SETUP_GUIDE.md` — alerting setup.
21. `PRODUCTION_BACKUP_IDENTITY_GUIDE.md` — backup identity.
22. `OFFSITE_BACKUP_PITR_RUNBOOK.md` — off-site/PITR runbook.
23. `RESTRUCTURING_POLICY_EVIDENCE.md` — restructuring evidence.
24. `TCDC_REPORTING_EVIDENCE.md` — TCDC evidence.
25. `FINANCIAL_RECONCILIATION_EVIDENCE.md` — reconciliation evidence.
26. `FRONTEND_E2E_EVIDENCE.md` — E2E evidence.

## Pilot conditions
1. Scope locked to one institution and one branch set.
2. Pilot data only.
3. Accrual kept manual (`InterestAccrual:Enabled=false`).
4. Penalties, overpayment refunds, restructuring disabled.
5. TLS at the edge.
6. Backups verified daily.
7. Reconciliation signed off daily.
8. Incident contact and rollback owner named.

## Sign-off
| Role | Responsibility | Signature | Date |
|---|---|---|---|
| System owner | Accepts pilot scope and residual risk | | |
| Finance lead | Approves accrual ledgers; owns reconciliation | | |
| Compliance lead | Owns TCDC/BOT filing readiness | | |
| DevOps lead | Owns backup, DR, TLS, monitoring | | |
| Security lead | Owns VAPT and security acceptance | | |
EOF
echo done
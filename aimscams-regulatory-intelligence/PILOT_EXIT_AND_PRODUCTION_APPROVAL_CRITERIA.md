# Pilot Exit and Production Approval Criteria

**Date:** 2026-12-05

## Pilot exit criteria
1. P4-03 executed on PostgreSQL (done).
2. P4-09 manual accrual E2E test (done).
3. Edge TLS enforced.
4. Daily backup verified.
5. Daily reconciliation signed off.
6. Incident contact and rollback owner named.

## Production approval gates
| Gate | Requirement |
|---|---|
| G1 | P4-01 closed: automated accrual posts balanced journals with Finance-approved ledgers, proven by test and reconciliation |
| G2 | P4-04 closed: encrypted off-site backups, WAL archiving, PITR rehearsed, RPO/RTO documented |
| G3 | P4-08 closed: official TCDC forms mapped and generation tested |
| G4 | SEC-01 and SEC-02 closed: TLS/headers enforced and independent VAPT passed |
| G5 | P4-06 closed: centralized monitoring and alerting with on-call routing |
| G6 | P4-03 and P4-09 closed: PostgreSQL acceptance and manual accrual E2E test |
| G7 | P4-07 decided: implemented with approved policy or formally excluded |
| G8 | Operational runbooks signed |
| G9 | Data-protection registration and member-consent controls confirmed |

## Current status
- G6: CLOSED (done).
- G1-G5, G7-G9: OPEN (external blockers).
EOF
echo done
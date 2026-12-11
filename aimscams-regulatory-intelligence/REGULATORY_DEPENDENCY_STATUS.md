# Regulatory Dependency Status

**Date:** 2026-12-05
**Phase:** 5

## 1. Status of regulatory-dependent items

| Item | Canonical ID | Status | Notes |
|---|---|---|---|
| Penalty rates and calculation | P4-07 | Blocked - external dependency | No approved penalty policy/rates in repository or owner decisions. Not implemented; no invented policy. |
| Overpayment refundability | P4-07 | Blocked - external dependency | No approved policy. Not implemented. |
| Restructuring policy (reschedule, restructure, write-off) | P4-07 | Blocked - external dependency | No approved policy. Not implemented. |
| TCDC reporting templates | P4-08 | Blocked - external dependency | Official templates, field dictionary, and filing calendar not obtained. No TCDC forms fabricated. |
| Automated accrual institution configuration | P4-09 | Implemented mechanism; awaiting Finance approval | `AccrualPostingSettings` entity/endpoints exist; runs fail closed until Finance selects ledgers/actor/currency. |

## 2. What was NOT invented

- No penalty rates, overpayment refund rules, or restructuring logic was added.
- No TCDC form, field, or filing calendar was fabricated.
- No Finance ledger mappings were invented; automated accrual uses institution-level configuration selected by Finance (OD-006).

## 3. Required external inputs to unblock

1. Approved penalty rate schedule and calculation method (per product).
2. Approved overpayment treatment (refund vs. credit to next installment).
3. Approved restructuring policy (eligibility, terms, approval authority).
4. Official TCDC templates, field dictionary, and filing calendar.
5. Finance-approved accrual posting configuration (debit/credit ledgers, service identity, currency) per institution.
6. Off-site backup replication and encryption-at-rest decision.
7. VAPT engagement and findings remediation.
8. Distributed rate-limiting store decision (Redis or DB-backed).

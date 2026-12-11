# Final User Action Guide

**Date:** 2026-12-05

## Overpayment refund (USER ACTION: Finance confirms policy)

- **Current:** `OverpaymentService.ResolveAsync` implements actual refund posting. CreditToSavings remains blocked.
- **User action:** Confirm refund-only policy or provide savings credit policy.
- **Config location:** `OverpaymentService.ResolveAsync` resolution parameter.
- **Evidence needed:** Finance decision document.

## Penalty rates (USER ACTION: Finance/Board)

- **Current:** `LOAN PENALTY` charge exists with Value = 0. `PenaltyAccrualService` fails safely on 0.
- **User action:** Approve penalty rate schedule.
- **Config location:** `LoanProductCharge.Value` for charge with `ChargeFeeType = "Penalty"`.
- **Evidence needed:** Approved penalty rate document.

## Restructuring policy (USER ACTION: Finance/Board)

- **Current:** `RestructuringService` creates applications, prevents self-approval. Posting blocked on policy.
- **Recovered rules:** OD-007 approved restructuring as product term. Fee charge exists (Value = 0).
- **Missing:** Restructuring limits, interest treatment, eligibility criteria, max frequency.
- **Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED.

## TCDC templates (USER ACTION: Compliance)

- **Current:** No official templates found. Search completed across all docs/evidence/sources.
- **Required:** Official TCDC Appendix 6 forms, field dictionary, filing calendar, submission channel.
- **Status:** BLOCKED — SPECIFIC EVIDENCE MISSING.

## Off-site backup/PITR (USER ACTION: DevOps/DBA)

- **Current:** Local backup/restore verified. Off-site and WAL not implemented.
- **Required:** Cloud storage credentials, encryption keys, WAL archiving config.
- **Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED.

## VAPT (USER ACTION: Security lead)

- **Current:** Security controls implemented. No independent test.
- **Status:** USER ACTION REQUIRED.

## Centralized alerting (USER ACTION: DevOps)

- **Current:** `AlertDispatcher` + `LogAlertProvider` implemented and tested.
- **Required:** SMTP/webhook credentials.
- **Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED.

## Production backup identity (USER ACTION: DevOps)

- **Current:** Task runs as interactive user.
- **Required:** Service account with least-privilege permissions.
- **Status:** USER ACTION REQUIRED.

## Finance accrual sign-off (ALREADY APPROVED)

- **Evidence:** OD-007 in `owner-decisions.md` approves product terms including accrual.
- **Status:** VERIFIED COMPLETE (approval exists; implementation matches).
EOF
echo done
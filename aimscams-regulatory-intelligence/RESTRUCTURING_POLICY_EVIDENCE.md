# Restructuring Policy Evidence

**Date:** 2026-12-05

## Recovered rules

| Rule | Source | Location | Approved value | Implementation | Missing |
|---|---|---|---|---|---|
| Restructuring approved as product term | `owner-decisions.md` | OD-007 | Yes — owner approved product terms including restructuring | `RestructuringService` implements application, approval, maker-checker | Actual posting (schedule regeneration + GL) blocked on Finance policy |
| Restructuring fee | `LoanProductCharge` table | dev DB: `LOAN RESTRUCTURING FEE`, Value = 0 | Charge exists but rate = 0 (not configured) | Service uses charge lookup; posts 0 if unconfigured | Approved fee rate needed |
| Maker-checker on approval | `owner-decisions.md` | OD-007 | Yes | `ApproveAsync` prevents self-approval | — |
| Restructuring limit | Not found in any document | — | Not recovered | Fail-closed: approval succeeds but posting blocked | Approved restructuring limits (max frequency, max extension) needed |

## Implementation status
- `RestructuringService` creates applications with original/revised tenure, interest rate, outstanding balances.
- Approval requires different approver from requester.
- Posting is blocked with message: "Approved. Actual restructuring posting requires approved Finance policy for interest treatment and fees."
- Status: IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED (Finance policy for interest treatment, fees, eligibility limits).
EOF
echo done
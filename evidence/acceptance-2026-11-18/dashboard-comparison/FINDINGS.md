# Dashboard comparison findings

Date: 2026-11-18

## Scope

The Enterprise dashboard was compared with the open Wakandi dashboard at
`https://cams.wakandi.co.tz/dashboard` on the Overview, Members and Loans tabs.
The comparison used live DOM structure, observed request names, the preserved
Wakandi JavaScript bundle, the local EF Core schema and a real report response
from a disposable PostgreSQL database. No Wakandi customer names, financial
values, cookies, tokens or session details are recorded here.

Preserved bundle evidence:

| Item | Value |
|---|---|
| Bundle | `https://cams.wakandi.co.tz/8179.7e9b8fdd242cdbdd.js` |
| SHA-256 | `1101C35517C922BD0981CF17970A3A4456EFE9CBA19A9F209AD907F330751C5D` |
| Local copy | `C:\Users\atili\AppData\Local\Temp\opencode\wakandi-dashboard-bundle\dashboard.js` |
| REA evidence id | `ev_f056d3a43001e4a5d3ef6a0af2c1b8575d570fd9653e5b11943a1b5e36eccd18` |
| REA findings | 37 across 1 parsed JavaScript file, 0 parse failures |

The local model cannot view image input in this session, so the saved screenshots
remain human-review evidence only. Visual acceptance is still open.

## Wakandi structure observed

| Tab | Cards | Chart panels rendered on canvas | Table panels | Report endpoints observed |
| --- | ---: | ---: | ---: | ---: |
| Overview | 4 | 3 | 0 | 4 metric endpoints + 3 chart endpoints |
| Members | 8 | 8 | 1 | 8 metric endpoints + 9 panel endpoints |
| Loans | 3 | 3 | 4 | 3 metric endpoints + 7 panel endpoints |

All rendered chart panels use an Angular `app-bar-chart` component backed by a
`<canvas>` element. The observed report names are:

- Overview: `TotalMembers`, `ClientsInArrears`, `TotalArrears`, `OutstandingLoans`,
  `CashFlowData`, `FinancialSummaryData`, `PARData`.
- Members: `ActiveMembersForMembersTab`, `NewMembersMTDForMembersTab`,
  `GrowthRateForMembersTab`, `ChurnRateForMembersTab`,
  `ActiveYouthMembersForMembersTab`, `InactiveGreater90DaysMembersForMembersTab`,
  `AverageSavingsForMembersTab`, `WithActiveLoansForMembersTab`,
  `MembersGrowthDataForMembersTab`, `NewAndRecurringForMembersTab`,
  `RegisteredUsersOverTimeForMembersTab`, `ChurnedUsersOverTimeForMembersTab`,
  `TotalMembersByGenderForMembersTab`, `TotalMembersByAgeGapForMembersTab`,
  `DisabilityStatus`, `ImpairmentType`, `ChurnedMembersByGenderForMembersTab`.
- Loans: `LoansDisbursed`, `LoanAmountDisbursed`, `LoanTotalDefaults`,
  `LoanDisbursementsByProduct`, `LoanApplicationStages`,
  `LoanTransactionsAmountForLoanTab`, `LoanProductInsights`, `LoanPARSummary`,
  `LoanLossRatios`, `LoanGuarantorExposure`.

### Bundle contract details

Static analysis of the preserved bundle established these shapes without
recording any live values:

- Overview metric keys are `totalMembers`, `outstandingLoans`, `totalArrears` and
  `clientsInArrears`.
- Overview chart keys are `CashFlowData`, `FinancialSummaryData` and `PARData`.
- `CashFlowData` rows use `x_axis`, `y_axis_label` (`Collections` or
  `Disbursements`), `y_axis_value` and `MonthNum`.
- `FinancialSummaryData` rows use `endDate`, `x_label` and `y_value`.
- `PARData` rows use `x_label` and `y_value` across four day-bucket labels.
- Loans chart keys include `LoanDisbursementsByProduct`, `LoanApplicationStages`,
  `LoanTransactionsAmountForLoanTab`, `LoanProductInsights`, `LoanPARSummary`,
  `LoanLossRatios` and `LoanGuarantorExposure`.
- `buildDashboardParameters()` sends `branch`, `gender`, `age`, `clientType`,
  `product`, `startDate` and `endDate`.

The bundle defines the shapes and names. It does not define the approved business
meaning of collections, shares, PAR cutoffs, default, non-performing exposure or
filter semantics. Those definitions remain owner decisions.

## Local schema mapping

The local database can answer only part of the Wakandi dashboard contract.

| Wakandi domain | Local fields that can be queried now | Missing authoritative data |
|---|---|---|
| Members | `Clients.Id`, `InstitutionId`, `BranchId`, `Status`, `JoinedAt` | Status history, date of birth, gender, disability, impairment, recurring-member classification |
| Loans disbursed | `Loans.DisbursedAt`, `PrincipalAmountMinor`, `Product`, `Status`, `ClientId`, `BranchId` | Outstanding principal, repayment schedule, transactions, charge-off, loss provision |
| Loan applications | `LoanApplications.Stage`, `ClientId`, `InstitutionId` | Approved stage semantics and status history |
| Arrears | `LoanAccounts.OverdueDays` only | Arrears amount, principal at risk, PAR cutoffs and PAR basis |
| Funds in and out | Loan disbursements only | Collections, savings transactions and cash-flow classification |
| Savings and shares | No authoritative balance field in the dashboard contract | Savings balances, share capital and product-level aggregates |
| User trends | Identity user records exist | Historic registration and churn reporting contract |

Unsupported panels are therefore reported with explicit reasons. They are not
approximated from unrelated fields.

## Implemented Enterprise contract

`GET /api/dashboard/reports` is now the dashboard report endpoint.
`GET /api/dashboard/members` remains for compatibility. The report endpoint
requires authentication and `dashboard.members.view`, scopes by institution and
granted branches, sets `Cache-Control: no-store`, and returns integer strings so
large counts and minor units survive JSON transport without precision loss.

Supported metrics:

| Key | Definition |
|---|---|
| `totalMembers` | Count of scoped clients |
| `activeMembers` | Count of scoped clients with `Status = ACTIVE` |
| `newMembersThisMonth` | Count of scoped clients with `JoinedAt` in the current UTC month |
| `membersWithActiveLoans` | Distinct scoped loan clients with a loan whose `Status = ACTIVE` |
| `clientsWithOverdueLoanAccounts` | Distinct scoped clients with a loan account whose `OverdueDays > 0` |
| `loansDisbursed` | Count of scoped loans with `DisbursedAt` set |
| `amountDisbursedMinor` | Sum of `PrincipalAmountMinor` for scoped disbursed loans |
| `loanApplicationsRecorded` | Count of scoped loan applications |

Supported charts:

| Key | Definition |
|---|---|
| `membersGrowth` | Cumulative scoped client count over 12 UTC month buckets |
| `loanDisbursementsByMonth` | Disbursed principal minor units over 6 UTC month buckets |
| `loanDisbursementsByProduct` | Disbursed principal minor units grouped by loan product |
| `loanApplicationStages` | Scoped application count grouped by stage |
| `clientsByStatus` | Scoped client count grouped by status |

Twenty-five panels remain explicitly unavailable. The main groups are cash flow,
savings and shares, PAR, clients in arrears, principal in arrears, outstanding
principal, growth and churn formulas, age/gender/disability segmentation, loan
defaults, loan transactions, product insights, loss ratios and guarantor
exposure. Each entry carries a key, title and reason in the report response.

The React dashboard no longer renders synthetic cards, filters, progress bars,
notes or chart values. It renders only validated report data. The parser rejects
malformed values, negative or non-integer values, `activeMembers > totalMembers`,
and chart label/series length mismatches. Minor-unit values are displayed as raw
integer minor units with an explicit unit note; they are not presented as
currency amounts because conversion and rounding rules are not approved.

## Real database verification

A real session was created against the disposable database
`aimscams_manual_audit_20261118` on the preserved local PostgreSQL server. The
challenge was created only in that disposable copy, verified through the real
`/api/auth/verify-otp` endpoint, and the issued cookie was used for
`GET /api/dashboard/reports`. No preserved development database was modified.

The response was compared with independent SQL aggregates using the same scope
and definitions. Result:

| Measure | Result |
|---|---:|
| Report status | 200 |
| Metrics matching direct SQL | 8/8 |
| Charts matching direct SQL | 5/5 |
| Explicitly unavailable panels | 25 |
| Overall comparison | Pass |

Sanitized evidence: `REAL_DATABASE_REPORT_VERIFICATION.json` in this directory.
No credential, OTP, cookie, token, customer name or financial value from that
session is recorded in the repository evidence.

## Removed stale guidance

The earlier "safe local fix" in this file recommended adding SVG charts to the
synthetic panels and keeping the synthetic labels. That guidance is withdrawn.
Synthetic values, demo filters and synthetic development notes are not
acceptable in user-facing product screens. The renderer is retained only because
it is now driven by validated database-backed aggregates.

## Remaining decisions

NO-GO remains in force. Product and finance owners must still approve the
unresolved metric definitions, filter behavior, timezone and period semantics,
currency presentation and the disposition of every unavailable panel. Human
visual review of the saved screenshots also remains outstanding.

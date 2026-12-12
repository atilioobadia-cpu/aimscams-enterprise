# Dashboard data gaps

This file records remaining dashboard metrics/charts that are not backed by authoritative data in the local AIMSCams Enterprise schema or do not have approved business definitions. `Outstanding loan principal` and `Principal in arrears` became report-backed under D-031; all other gaps below remain unchanged. The dashboard keeps unsupported charts visibly marked with concise statuses and shortens empty states so they do not dominate the page. The data definitions below remain the source of truth for future wiring.

## Reference series mapping

Keep these measures separate when transaction posting is introduced. The Overview cash-flow chart and the Loans repayment chart are different comparisons and must not share a fabricated series.

| View / chart | Series or grouping shown | Correct source and calculation | Current status |
|---|---|---|---|
| Overview: Funds In vs Funds Out | Posted funds in vs posted funds out by month | Sum posted cash or ledger inflows and outflows by transaction date, institution and authorized branch. Apply the transaction journal's reversal handling. | Unavailable; no transaction journal exists. |
| Members: Members Growth (Cumulative) | Total members vs active members at each month end | Member registration date plus effective-dated status history. Current status cannot be projected backward to previous months. | Unavailable as this comparison; only current status and registration date exist. |
| Members: Active member count/activity | Activity within the selected period or trailing 30 days | Dated transaction or account activity, with a last-activity date. A current `Client.Status` value is not evidence of recent activity. | Unavailable until dated activity is recorded. |
| Members: New vs Recurring Members | New vs recurring member counts by month | Requires an approved recurring-membership rule and dated membership or activity events. | Unavailable; no activity history or recurring rule. |
| Members: Registered Users Over Time | Cumulative registrations by month | Count clients by `JoinedAt` through each month-end within the selected filters and access scope. | Supported by the current dashboard API. |
| Members: Churned Users Over Time / by Gender | Churned counts by month / gender | Requires a persisted churn event/status date and a structured gender field. | Unavailable. |
| Members: Gender, Age, Disability, Impairment | Member count by demographic category | Requires structured, populated profile fields and a defined age-band convention. | Unavailable; `ProfileJson` is not an approved analytics contract. |
| Loans: Disbursements by Product | Disbursed amount grouped by loan product | Sum each disbursement amount by product and disbursement date. The current loan record supports a single principal amount and disbursement date. | Supported from saved loan records. |
| Loans: Loan Application Stages | Application count grouped by saved workflow stage | Count applications by persisted `Stage`, institution and authorized member/branch scope. | Supported from saved loan applications. |
| Loans: Transactions Amount | Disbursement amount vs repayment amount by month | Sum posted disbursement events against posted repayment events by transaction date. Keep both series in the same currency and reporting period. | Unavailable until both transaction types are persisted. Do not substitute application counts or cash-flow totals. |
| Loans: Loan Product Insights | Product, loan count, default count and average period | Count scoped saved loans and average saved `TermMonths`; default count requires an approved classification and as-of rule. | Product, count and average period are backed by saved loans; when the filtered loan set is empty, count/default/average totals are 0. With loans present, defaults remain unavailable until classified. |
| Loans: PAR Summary / Risk Snapshot | Current, 1–30, 30–90 and 90+ day buckets | Requires approved DPD boundaries, as-of date, outstanding principal-at-risk basis, and distinct loan/member counting rules. | Unavailable until definitions and transaction-backed balances exist. |
| Loans: Loan Loss Ratios | Charge-off, recovery, net charge-off and annual loss ratios | Requires posted charge-off and recovery amounts, approved numerator/denominator rules and period definitions. | Unavailable; no loss-event source or approved formulas. |
| Loans: Loan Guarantor Exposure | Loans guaranteed, self-guaranteed, exposure and arrears by guarantor | Requires persisted guarantor-to-loan links and an approved exposure / arrears basis. | Unavailable; no guarantor records are stored. |
| Members: Churned Members by Gender | Male, Female, Not Defined and Total churned-member counts | Requires structured gender and a persisted churn event/status date. | Table structure is present; values are unavailable. |

Branch, product, date and client-type filters are sent to the dashboard report API. Client type is read from `Client.ClientType`; gender, age and disability remain unavailable until structured profile fields are stored and populated. Product filtering remains specific to loan-linked clients and loans.

For report-backed count and bar metrics/charts, a valid empty result is rendered as `0`; `Unavailable` is reserved for a missing authoritative data source or an unapproved calculation. Unsupported keyless metrics show `No data`. Unsupported or empty non-line charts show `No chart data`. Line charts with unavailable, empty, or all-zero ready series show `No trend data`.

## Owner-approved calculation rules (2026-11-24)

- Cash flow uses posted, completed/settled events by transaction date. Pending and failed events are excluded; reversals reduce the original transaction rather than count as independent outflows.
- Demographics are sourced from member KYC: gender, date of birth, disability flag, and client type. Age bands are 18-25, 26-35, 36-45, 46-55, 56-65 and 65+.
- Activity rules: active means activity in the selected period or trailing 30 days; recurring means activity in consecutive periods; churn means prior activity with no current activity or no activity in 90 days, with a dated status change recorded.
- A loan defaults when its status is Defaulted, Written Off or NPL, or it exceeds 90 DPD. Evaluate at the selected period's last business day or current date.
- PAR uses distinct accounts and members, principal outstanding as amount at risk, total active outstanding principal as denominator, and standard non-overlapping DPD buckets (1-30, 31-60, 61-90, 91-179, 180+). PAR % is amount at risk divided by total outstanding principal.
- Loss ratios use posted charge-off/recovery events: charge-off / average outstanding portfolio; recovery / charge-off; net charge-off / average outstanding portfolio; annual loss is net charge-offs annualized over the selected period. Default to rolling 12 months.
- Guarantor exposure counts linked loans, detects self-guarantees by borrower/guarantor ID, sums principal plus accrued interest, and counts accounts with DPD > 0 as in arrears.
- Savings/shares/loans is a current-balance chart as of the selected date (today by default): active savings balances, share-capital balances, and outstanding loan principal. Cash flow remains period activity.

## Owner-approved calculation rules (2026-11-26, D-031)

- `Outstanding loan principal`: within the granted institution and the same filtered client scope as `clientsWithOverdueLoanAccounts`, sum `LoanAccount.Balance` for accounts where `Balance > 0`, then convert major currency to integer minor units with `decimal.Round(sum * 100m, 0, MidpointRounding.AwayFromZero)`.
- `Principal in arrears`: use the same institution scope, filtered client scope, positive-balance filter, and rounding rule as `Outstanding loan principal`, but include only accounts where `OverdueDays > 0`.
- These two current-balance KPIs do not establish historical principal-at-risk, PAR, transaction postings, or a principal-only balance field.

These rules are approved, but their source records are not all in the current schema. Cash/repayment journals, transaction reversal links, effective-dated member activity, structured KYC demographics, account balance snapshots, charge-off/recovery events, share-capital balances, and guarantor-to-loan links must be persisted before those measures can produce accurate values. Current loan accounts expose `Balance` and `OverdueDays` without a dated snapshot or an explicit principal-only balance field. Under D-031 those fields are used only for the two current Overview KPI formulas above; they are not silently treated as historical principal-at-risk data or used for PAR.

## Overview

| KPI | Status | Source and calculation | Current handling |
|---|---|---|---|
| Outstanding loan principal | Report-backed under D-031 | Sum positive scoped `LoanAccount.Balance` and round to integer minor units as approved on 2026-11-26. | Renders as `TZS` from the dashboard report API; zero is a valid result. |
| Principal in arrears | Report-backed under D-031 | Same scoped positive-balance sum and rounding, limited to `LoanAccount.OverdueDays > 0`. | Renders as `TZS` from the dashboard report API; zero is a valid result. |

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Funds In vs Funds Out | Data gap | No confirmed transaction/ledger/collection/payment records exist in the local schema for Funds In. Disbursed loans may inform Funds Out, but Funds In cannot be derived without approved source records. | Compact chart panel shows "No chart data" without exposing internal schema notes. |
| Total Savings, Shares & Loans | Data gap | SavingsAccount has no balance/amount field; no share capital/share balance records exist; "Loans" basis is not approved for this summary. | Compact chart panel shows "No chart data" without exposing internal schema notes. |
| Risk Snapshot: PAR Buckets | Definition/data gap | PAR cutoffs/basis are not approved. LoanAccount.OverdueDays and LoanAccount.Balance exist, but the authoritative outstanding PAR amount basis is not approved. | Compact chart panel shows "No chart data" without exposing internal schema notes. |

## Members

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Member Growth | Ready when records exist | Derived from Clients.JoinedAt in granted branch scope. Total Members is cumulative; New Members is monthly count. | Renders from the dashboard report API; shows a compact empty state when the scoped dataset is empty. |
| Member Activity | Ready when records exist | Active is defined as Client.Status == ACTIVE (case-insensitive). Inactive includes all other scoped client statuses. | Renders from the dashboard report API; shows a compact empty state when the scoped dataset is empty. |
| Loan Participation | Ready when records exist | "With active loans" uses distinct scoped clients with Loan.Status == Active and non-null ClientId. "Without active loans" is scoped total members minus with-active-loans, floored at 0. | Renders from the dashboard report API; shows a compact empty state when the scoped dataset is empty. |

## Loans

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Loan Disbursement Trends | Ready when records exist | Derived from disbursed Loans (DisbursedAt != null) using PrincipalAmountMinor for amount and disbursed loan count for count labels/tooltips. | Renders as a full-width line chart from the dashboard report API with x and y axes/ticks; unavailable, empty, and all-zero ready series show "No trend data". The unsupported loan-transaction comparison is not presented on this tab. |
| Defaults by Loan Product | Definition gap | Default classification is not approved in the local schema/business rules. | Compact chart panel shows "Unavailable" without exposing internal schema notes. |
| Portfolio at Risk (PAR) | Definition/data gap | PAR cutoffs/basis and outstanding overdue amount definition are not approved. | Compact chart panel shows "Unavailable" without exposing internal schema notes. |

## Removed unavailable-card items

The former "Unavailable in the current data model" dashboard card remains removed from the UI. Unsupported chart panels show a short status only; schema and definition details stay in this document. No values are estimated until an authoritative source and calculation rule are approved.

## Presentation rule

- Keep the Dashboard title and refresh action on one compact header row, with Overview, Members, and Loans tabs directly above the content.
- Keep Funds In vs Funds Out full width, followed by two half-width charts. In Members, keep cumulative registrations and churn-over-time full width, with the demographic charts in half-width pairs and the churn-by-gender table at the bottom. In Loans, keep the first two charts half width, the Loan Disbursement Trends line chart full width, then show the requested tables full width. Do not present the unsupported disbursement/repayment comparison as a loan trend.
- Use a shared 880px by 800px wizard size, capped by the viewport, based on New User. Lay out metrics as short, aligned tiles and charts in a responsive two-column grid. Empty or unavailable chart states must stay compact; use concise `0`, `No chart data`, `No trend data`, or `No data` statuses and never fill large chart areas with dashed empty placeholders.
- Use the AIMSCAMS tokens in `src/tokens.css` for chart colors. Do not display internal schema explanations as user-facing dashboard copy.

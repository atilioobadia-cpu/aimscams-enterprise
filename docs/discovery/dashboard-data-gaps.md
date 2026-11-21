# Dashboard data gaps

This file records dashboard metrics/charts that are currently not backed by authoritative data in the local AIMSCams Enterprise schema or do not have approved business definitions. The dashboard renders these charts with a clean in-card empty state until data wiring is approved and implemented.

## Overview

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Funds In vs Funds Out | Data gap | No confirmed transaction/ledger/collection/payment records exist in the local schema for Funds In. Disbursed loans may inform Funds Out, but Funds In cannot be derived without approved source records. | Chart card shows "No data available yet" empty state. |
| Total Savings, Shares & Loans | Data gap | SavingsAccount has no balance/amount field; no share capital/share balance records exist; "Loans" basis is not approved for this summary. | Chart card shows "No data available yet" empty state. |
| Risk Snapshot: PAR Buckets | Definition/data gap | PAR cutoffs/basis are not approved. LoanAccount.OverdueDays and LoanAccount.Balance exist, but the authoritative outstanding PAR amount basis is not approved. | Chart card shows "No data available yet" empty state. |

## Members

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Member Growth | Ready when records exist | Derived from Clients.JoinedAt in granted branch scope. Total Members is cumulative; New Members is monthly count. | Renders from database records; shows clean empty state if no scoped records. |
| Member Activity | Ready when records exist | Active is defined as Client.Status == ACTIVE (case-insensitive). Inactive includes all other scoped client statuses. | Renders from database records; shows clean empty state if no scoped records. |
| Loan Participation | Ready when records exist | "With active loans" uses distinct scoped clients with Loan.Status == Active and non-null ClientId. "Without active loans" is scoped total members minus with-active-loans, floored at 0. | Renders from database records; shows clean empty state if no scoped records. |

## Loans

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Loan Disbursement Trends | Ready when records exist | Derived from disbursed Loans (DisbursedAt != null) using PrincipalAmountMinor for amount and disbursed loan count for count labels/tooltips. | Renders from database records; shows clean empty state if no scoped records. |
| Defaults by Loan Product | Definition gap | Default classification is not approved in the local schema/business rules. | Chart card shows "No data available yet" empty state. |
| Portfolio at Risk (PAR) | Definition/data gap | PAR cutoffs/basis and outstanding overdue amount definition are not approved. | Chart card shows "No data available yet" empty state. |

## Removed unavailable-card items

The former "Unavailable in the current data model" dashboard card was removed from the UI. Its information is recorded here. Affected metrics remain undocumented for calculation until owner-approved definitions and authoritative data sources are available.

# Dashboard data gaps

This file records dashboard metrics/charts that are currently not backed by authoritative data in the local AIMSCams Enterprise schema or do not have approved business definitions. The dashboard keeps unsupported charts visibly marked as unavailable and shortens empty states so they do not dominate the page. The data definitions below remain the source of truth for future wiring.

## Overview

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Funds In vs Funds Out | Data gap | No confirmed transaction/ledger/collection/payment records exist in the local schema for Funds In. Disbursed loans may inform Funds Out, but Funds In cannot be derived without approved source records. | Compact chart panel shows "Unavailable" without exposing internal schema notes. |
| Total Savings, Shares & Loans | Data gap | SavingsAccount has no balance/amount field; no share capital/share balance records exist; "Loans" basis is not approved for this summary. | Compact chart panel shows "Unavailable" without exposing internal schema notes. |
| Risk Snapshot: PAR Buckets | Definition/data gap | PAR cutoffs/basis are not approved. LoanAccount.OverdueDays and LoanAccount.Balance exist, but the authoritative outstanding PAR amount basis is not approved. | Compact chart panel shows "Unavailable" without exposing internal schema notes. |

## Members

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Member Growth | Ready when records exist | Derived from Clients.JoinedAt in granted branch scope. Total Members is cumulative; New Members is monthly count. | Renders from the dashboard report API; shows a compact empty state when the scoped dataset is empty. |
| Member Activity | Ready when records exist | Active is defined as Client.Status == ACTIVE (case-insensitive). Inactive includes all other scoped client statuses. | Renders from the dashboard report API; shows a compact empty state when the scoped dataset is empty. |
| Loan Participation | Ready when records exist | "With active loans" uses distinct scoped clients with Loan.Status == Active and non-null ClientId. "Without active loans" is scoped total members minus with-active-loans, floored at 0. | Renders from the dashboard report API; shows a compact empty state when the scoped dataset is empty. |

## Loans

| Chart | Status | Gap | Current handling |
|---|---|---|---|
| Loan Disbursement Trends | Ready when records exist | Derived from disbursed Loans (DisbursedAt != null) using PrincipalAmountMinor for amount and disbursed loan count for count labels/tooltips. | Renders from the dashboard report API; shows a compact empty state when the scoped dataset is empty. |
| Defaults by Loan Product | Definition gap | Default classification is not approved in the local schema/business rules. | Compact chart panel shows "Unavailable" without exposing internal schema notes. |
| Portfolio at Risk (PAR) | Definition/data gap | PAR cutoffs/basis and outstanding overdue amount definition are not approved. | Compact chart panel shows "Unavailable" without exposing internal schema notes. |

## Removed unavailable-card items

The former "Unavailable in the current data model" dashboard card remains removed from the UI. Unsupported chart panels show a short status only; schema and definition details stay in this document. No values are estimated until an authoritative source and calculation rule are approved.

## Presentation rule

- Keep the Dashboard title and refresh action on one compact header row, with Overview, Members, and Loans tabs directly above the content.
- Lay out metrics as short, aligned tiles and charts in a responsive two-column grid. Empty or unavailable chart states must stay compact; never fill large chart areas with dashed empty placeholders.
- Use the AIMSCAMS tokens in `src/tokens.css` for chart colors. Do not display internal schema explanations as user-facing dashboard copy.

# Report query catalogue (bounded draft)

**Status:** inventory of reports visible in current source and evidence-backed query contracts. It deliberately does not define unverified regulatory layouts, financial formulas, or filtering defaults.

| Report / dashboard output | Observed source entities | Required query shape to specify | Current source state / gap |
|---|---|---|---|
| Member growth and demographics | `Clients`; member/KYC fields | As-of date; branch, gender, age band, client type, product; count distinct member IDs; distinguish current snapshots from dated registration events. | Basic growth/activity charts exist. Historical KYC snapshots and some filters are not demonstrated. |
| Funds in vs funds out | `FinancialTransactions`, journal lines, possibly client/product references | Posted transactions only; define transaction date vs session date, reversals and cash-flow type; group period; branch/date/product/client filters. | Current dashboard can be unavailable if transactions cannot join product/client filters; no assertion of full chart correctness. |
| Savings, shares and loans balances | Savings/share account and loan-account subledgers, GL control | As-of balance; sum active balances by product; reconciliation to GL. | Current dashboard returns unavailable because savings/share balance snapshots are not recorded in current report model. |
| Loan application stages | `LoanApplications` | As-of/created date; branch/product/stage; count distinct applications; define terminal states. | A stage chart exists from applications. Confirm current status vocabulary and inclusive date semantics. |
| Disbursements by product / amount trends | `FinancialTransactions` with loan operation/account linkage, loan/product | Posted disbursements; date basis; gross principal vs net cash/fee; branch/product filters; exclude reversals or show net. | Disbursement charts and a paginated disbursement endpoint exist. Runtime and reversal semantics not verified here. |
| Repayment amount trends | `FinancialTransactions`, loan account, journal lines | Posted repayments; show cash received separately from gross disbursement principal; use transaction value date; exclude pending/rejected/reversed rows; branch/product/member/date scope. | Dashboard chart now reads linked posted loan operations and aggregates disbursement principal versus repayment cash received by month. |
| Defaults by product | `LoanAccounts`, products | As-of date; explicit default statuses and/or approved DPD threshold; count distinct loans/clients; define outstanding exposure. | Default-status chart exists. Threshold, as-of and denominator rules are not confirmed. |
| PAR / arrears summary | `LoanAccounts`, `LoanScheduleInstallments`, transaction allocations, product | As-of date; DPD buckets; distinct client and loan counts; outstanding principal balance; total outstanding portfolio denominator; saved grace/holiday rules; missing schedules surfaced distinctly. | Dashboard PAR table/charts derive DPD and overdue balances from persisted schedules with configured grace/holiday behavior. The current buckets are Current, 1-30, 31-90, and 91+ days. Open accounts without schedules keep PAR unavailable rather than treating missing schedules as zero. |
| Loan product insights | `LoanAccounts` rows loaded for report scope | Group by product name; count accounts; count default where `OverdueDays > 90` or status is Defaulted/WrittenOff/NPL; average tenure for positive tenures. | Table exists. Default is current stored status/DPD, with no report as-of evaluation; average “period” is raw tenure, without a normalized tenure unit. These calculations do not match a fully governed default/report definition yet. |
| Loan loss ratios | Posted loan-linked disbursement, repayment, write-off and recovery principal events; current loan principal subledger | Charge-off = posted written-off principal / time-weighted average outstanding principal; recovery = posted recoveries / posted write-offs; net charge-off = (write-offs - recoveries) / average outstanding principal; annual loss = net charge-off annualized by 12 / elapsed calendar months. Default period is rolling 12 months; selected report dates override it. | Implemented in `LoanLossRatioCalculator` and the Loans dashboard. Average portfolio is derived from daily closing principal reconstructed by value date. The report verifies event totals and reconstructed current principal against loan subledger fields; incomplete/mismatched history and a zero average balance produce an unavailable result with a reason. Reversals are excluded; loan-linked reversals remain blocked pending the linked reversal workflow. |
| Guarantor exposure | Loan-guarantor relation, borrower ID, current loan balances and DPD | Distinct guaranteed loans and persons; identify self-guarantee; calculate outstanding exposure/arrears as-of date. | Dashboard table explicitly unavailable; relation and balance source need verification. |
| Churned members by gender | Member activity transactions/accounts, dated status history, KYC gender | Explicit churn rule and window; use gender as-of chosen date; count distinct members and provide total. | Dashboard table explicitly unavailable; member last-activity/status-history evidence not established. |
| Trial balance / statements | Journal entries/lines, ledger opening/closing balances, active financial year | Account type and hierarchy; period/as-of; opening and movement; debit/credit sign; map to approved framework. | Accounting/report routes exist, but complete report formula and mapping are not verified in this package. |

## Query rules required for every report

- Institution/branch authorization and explicit as-of period.
- Population status rules, including posted/pending/rejected/reversed treatment.
- Key uniqueness and deduplication rule.
- Currency and minor-unit formatting.
- Null/unknown values; do not convert missing source data into zero.
- Exact joins and expected cardinality to avoid duplicate sums.
- Reconciliation assertion against source totals or GL control balances.
- Exported snapshot/version and audit metadata for regulated submissions.

## Readiness limit

The report catalogue is an implementation-planning aid, not an approved report specification. `report-data-dictionary.csv`, TCDC forms, LQ decisions, and the static implementation audit must be reconciled before query changes are designed.


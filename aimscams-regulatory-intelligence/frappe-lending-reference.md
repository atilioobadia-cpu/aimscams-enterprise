# Frappe Lending reference review

## Update: v16.8.4 release review (2026-12-04)

The official [v16.8.4 release](https://github.com/frappe/lending/releases/tag/v16.8.4) reports servicing fixes for approved-application guards, repayment-loop precision/no-progress, schedule-date/repost behavior, restructure status transitions, and backdated DPD processing without EMI demand. The release page identifies short commit `c3135b9` and was published 2026-12-02. Upstream labels the application [GPL-3.0](https://github.com/frappe/lending) and includes [GNU GPL v3 license text](https://github.com/frappe/lending/blob/develop/license.txt). This is a legal review flag: any future code copying, linking or distribution requires an authorized license-compatibility assessment; the current research did not copy upstream code.

The detailed behavior below was checked against official upstream `version-16` source files. Raw source at the exact release SHA could not be retrieved during this audit; therefore branch-level details may lag v16.8.4. These findings are a comparator only, not AIMSCams requirements or Tanzanian legal rules.

| Area | Upstream observation | Design lesson (not requirement) | Primary source |
|---|---|---|---|
| Repayment allocation | Loan Product config stores collection offset sequences separately for standard/sub-standard/written-off assets and settlements, with linked GL accounts. Repayment allocates against outstanding demand records. | Product/state-specific allocation should be persisted and previewable; “Charges, Interest, Principal” is not a universal standard. | [Loan Product schema](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan_product/loan_product.json); [Loan Repayment](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan_repayment/loan_repayment.py) |
| Schedule and precision | Product stores cadence, rate, schedule type, EMI rounding and advance-payment/BPI settings; schedule records persist EMI rows and residual adjustments. Release v16.8.4 cites a precision/no-progress fix. | Golden tests need boundary/precision and no-progress cases, not only one nominal installment. | [Loan schedule](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan_repayment_schedule/loan_repayment_schedule.py); [PR 1641](https://github.com/frappe/lending/pull/1641) |
| Charges | Loan products persist charges and posting accounts; disbursement and repayment use charge-demand flows. | A percentage fee must define assessment, timing, payable demand, income mapping, refunds/waivers and collection sequence. | [Loan Product schema](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan_product/loan_product.json); [Loan Disbursement](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan_disbursement/loan_disbursement.py) |
| Restructure | Separate initiated/approved/rejected document, with schedule recomputation and controls around dates and status changes. | Restructure should be first-class and auditable, not a direct edit to loan fields. | [Loan Restructure](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan_restructure/loan_restructure.py); [v16.8.4 release](https://github.com/frappe/lending/releases/tag/v16.8.4) |
| Write-off and recovery | Loan write-off checks authorization and outstanding principal; a separate write-off document and product GL accounts are involved; written-off recovery is modeled distinctly. | Write-off and later recovery require separate controlled events and accounts. Exact cancellation/accounting mechanics were not inspected at the release tag. | [Loan model](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan/loan.py); [Loan Repayment](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan_repayment/loan_repayment.py) |
| Classification and DPD | Daily classification is based on unpaid loan-demand records and configured NPA threshold; product code is not a Tanzania statutory interpretation. | Persist demand and as-of history, test cutoff and backdated behavior; source local thresholds from current legal/product rules. | [Loan model](https://raw.githubusercontent.com/frappe/lending/version-16/lending/loan_management/doctype/loan/loan.py); [Hooks](https://raw.githubusercontent.com/frappe/lending/version-16/lending/hooks.py) |
| Approval guard | Release notes report server-side guard so only eligible approved applications can become loans; earlier UI-only restrictions were insufficient. | Enforce eligibility on backend endpoints and cover unauthorized status calls. | [PR 1638](https://github.com/frappe/lending/pull/1638); [v16.8.4 release](https://github.com/frappe/lending/releases/tag/v16.8.4) |

Official PR/CI notes mention tests for approval guards and partial/full EMI advance schedule consistency; these are upstream test-source/CI reports, not local AIMSCams verification. No tests were executed in this AIMSCams research pass.

Status: initial read-only source review. This is reference-system behavior, not Tanzanian law or an AIMSCams requirement.

Review date: 2026-12-04

## Source identity

- Repository: [frappe/lending](https://github.com/frappe/lending)
- Branch reviewed: `develop`
- Branch head observed: [`67acadbd87ec437ffdfd9d150651c66306644c5d`](https://github.com/frappe/lending/commit/67acadbd87ec437ffdfd9d150651c66306644c5d)
- Commit date shown by GitHub: 2026-12-04
- License file: [`lending/license.txt` at the reviewed commit](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/license.txt)
- License identified by the repository: GNU GPL version 3.0.
- Method: official GitHub repository pages, branch metadata, pinned raw source files, and code-pattern search. No code was copied, run, or added to AIMSCams.

Because `develop` changes over time, use the commit permalink above when referring to these observations. Recheck the license and code before any future reuse.

## Verified source observations

| Area | Source evidence | Observation | Boundary |
|---|---|---|---|
| Product configuration | [`loan_product.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_product/loan_product.py) | Loan products include loan, payment, interest, penalty, suspense, write-off, and broken-period-interest accounts. They also select collection offset sequences by asset status. Account validation checks company association; standard-asset and substandard-asset sequences are required by the source validation. | These are Frappe fields and validations. They do not prove AIMSCams needs the same fields or that Tanzanian institutions must use them. |
| Repayment schedules | [`loan_repayment_schedule.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_repayment_schedule/loan_repayment_schedule.py) and [`repayment_schedule/utils.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_repayment_schedule/utils.py) | The schedule implementation handles monthly, daily, weekly, bi-weekly, quarterly, and one-time frequencies. The reviewed source also handles flat-rate schedules, configurable EMI rounding, moratoriums, broken-period interest, skipped installments, and schedule rebuilding after selected restructures. | Exact formulas and every branch are not independently validated here. Treat output as behavior of this commit only. |
| Interest accrual | [`loan_interest_accrual.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_interest_accrual/loan_interest_accrual.py) | The source provides company-level day-count choices including `Actual/365`, `30/365`, `30/360`, `Actual/360`, and a default `Actual/Actual` branch. The latter uses 365 or 366 days based on the calendar year. Interest accrual entries preserve a base amount, rate, period dates, and interest type. | These options are not recommended AIMSCams defaults. Confirm legal, product, contract, and accounting policy before defining a formula. |
| Repayment allocation | [`loan_repayment.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_repayment/loan_repayment.py), including `allocate_amounts`, `get_allocation_order`, and `calculate_amounts` | Repayment processing derives amounts from loan demands and configurable collection-offset sequences. The source distinguishes repayment types and tracks principal, interest, penalty, charges, and unbooked amounts. | Full ordering and edge-case behavior have not yet been exhaustively traced. Do not copy an allocation order into AIMSCams from this summary. |
| Disbursement and accounting | [`loan_disbursement.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_disbursement/loan_disbursement.py), [`loan_interest_accrual.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_interest_accrual/loan_interest_accrual.py), and [`loan_product.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_product/loan_product.py) | Disbursement and accrual code construct ledger entries from selected product and company accounts. Accrual posting separates receivable and income accounts and handles normal and penal interest. | Account names and mappings are ERPNext configuration, not AIMSCams COA mappings. Do not infer or seed AIMSCams accounts from them. |
| Repayment changes and reversals | [`loan_repayment.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_repayment/loan_repayment.py) | The source includes value dates, backdated-payment detection, accrual and demand reversal, repost processing, prepayment, advance payment, settlement, waivers, and cancellation handling. | This establishes feature presence, not correctness, suitability, or required AIMSCams behavior. |
| Tests | [`test_loan_repayment.py`](https://github.com/frappe/lending/blob/67acadbd87ec437ffdfd9d150651c66306644c5d/lending/loan_management/doctype/loan_repayment/test_loan_repayment.py) | Upstream tests include repayment cases for partial EMI advance payment and additional-interest demand allocation. | Test presence does not establish that the tests cover every rule or that their expected results fit AIMSCams. |

## Use in the AIMSCams research

Use Frappe Lending to identify design questions and possible edge cases, such as schedule conventions, day-count handling, charge timing, allocation sequences, and correction workflows. For each candidate:

1. Locate the exact source method and test at the pinned commit.
2. Record the observed behavior as a reference-system fact.
3. Find an independent legal, contract, or management-policy source before treating it as a requirement.
4. Compare the rule against AIMSCams source without changing code.
5. Create a synthetic golden case only after the rule and expected result are independently established.

Frappe Lending is released under GPL-3.0. Any future code reuse or adaptation requires a separate license review. This research does not authorize copying its implementation into AIMSCams.

## Remaining source review

- Trace the complete `calculate_amounts` and `allocate_amounts` paths, including all payment types and collection-offset sequence behavior.
- Trace exact schedule formulas through utility functions and tests, including rounding at each stage.
- Trace loan-charge configuration and posting for disbursement, repayment, waivers, and reversals.
- Review restructure, write-off, NPA, provision, and report behavior against AIMSCams needs without treating Frappe's values as local policy.
- Record relevant upstream test names and limitations without claiming that the tests were run in this research.

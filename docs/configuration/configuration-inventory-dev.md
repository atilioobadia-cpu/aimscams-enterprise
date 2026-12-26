# AIMSCAMS Enterprise — Configuration Inventory (Dev Database)

Source: `aimscams_enterprise_dev` on `127.0.0.1:55440` (verified via guarded startup script).
Captured: 2026-12-26. Method: API read-back through authenticated session.

> **Note:** The test database (`aimscams_enterprise_test`) should mirror this configuration.
> PostgreSQL was not directly queryable from this shell; all data below was read via the API.

---

## 1. Institution / Organisation Settings

| Field | Value |
|-------|-------|
| Name | MFSL MFI |
| Registration Number | 178-663-445 |
| Licence Number | MSP2Q21 |
| Tax Number | 178663445 |
| Address | P.O.BOX 22366 |
| Module Type | Microfinance |
| Mode | STANDARD |
| Stage | 2 |
| KYC Status | 1 (Verified) |
| Wakandi ID | 101457 |
| Preferred Saving Product | (none) |

---

## 2. Branches (4)

| Name | Code | Region | District | Active | Default | Employees |
|------|------|--------|----------|--------|---------|-----------|
| Main Branch | (none) | Dar es Salaam | Kinondoni | Yes | Yes | 24 |
| Arusha Branch | ARS | Arusha | Arusha City | Yes | No | 0 |
| Dar es salaam | DSM | Dar es salaam | Posta | Yes | No | 2 |
| Mwanza Branch | MWZ | Mwanza | Nyamagana | Yes | No | 12 |

---

## 3. Financial Years (3)

| Label | Prefix | Start | End | Active | Closed |
|-------|--------|-------|-----|--------|--------|
| SIM FY 2025 | (none) | 2025-01-01 | 2025-12-31 | No | No |
| SIM FY 2026 | FY_2026_ | 2026-01-01 | 2026-12-31 | Yes | No |
| MFSLMFI | MFSLMFI | 2027-01-01 | 2027-12-31 | No | No |

Active financial year: **SIM FY 2026** (2026-01-01 to 2026-12-31).

---

## 4. Interest Rates (1)

| Name | Type | Frequency | Rate | Start | End |
|------|------|-----------|------|-------|-----|
| 3.5% per Month - Fixed | Fixed | Monthly (1) | 3.5% | 2026-01-01 | 2026-12-31 |

---

## 5. Loan Products (5)

All 5 loan products have **blank interest income ledger** and **blank management fee ledger** assignments. This is a configuration gap.

| Name | Interest Rate | Interest Income Ledger | Management Fee Ledger | Status |
|------|--------------|----------------------|----------------------|--------|
| ASSET FINANCING | 3.5% | (blank) | (blank) | Active |
| BUSINESS LOAN | 3.5% | (blank) | (blank) | Active |
| EMERGENCY LOAN | 3.5% | (blank) | (blank) | Active |
| HOUSING LOAN | 3.5% | (blank) | (blank) | Active |
| STAFF LOAN | 3.5% | (blank) | (blank) | Active |

**Action required:** Assign interest income ledger and management fee ledger to each loan product in Settings → Products.

---

## 6. Savings Products (1)

| Name | Type | Min Balance | Status |
|------|------|-------------|--------|
| DOWN PAYMENT | Deposits | 0 | (none) |

---

## 7. Charges (4)

All charge amounts are **zero**. Charges are configured but not quantified.

| Charge Name | Type | Component | Value | Income Ledger |
|-------------|------|-----------|-------|---------------|
| INSURANCE | Fee | Loan Amount | 0 | c2f93282-779f-4281-ab74-06380624beab |
| LOAN MANAGEMENT FEE | Fee | Loan Amount | 0 | 3649af23-694f-4cd1-8e30-630fa8587709 |
| LOAN PENALTY | Penalty | Loan Amount | 0 | de023da7-de63-4099-bdf9-809a9aaa21df |
| LOAN RESTRUCTURING FEE | Fee | Loan Amount | 0 | a1d0cede-792c-4207-a95b-1ef98be5c356 |

**Action required:** Set charge values (amounts/percentages) in Settings → Charges.

---

## 8. Membership Policies (1)

| Name | Member Type | Status |
|------|-------------|--------|
| GROUP POLICY INDIVIDUAL | Group Individual | Approved |

---

## 9. Account Groups (Chart of Accounts — top 15 of 43)

| Code | Name |
|------|------|
| 1000 | CASH AND CASH EQUIVALENTS |
| 1100 | SHORT TERM INVESTMENTS |
| 1200 | TOTAL LOANS |
| 1300 | CUMULATIVE LOAN LOSSES |
| 1400 | INTEREST AND EXPECTED FEES |
| 1500 | CURRENT ASSETS |
| 1600 | LONG-TERM INVESTMENTS |
| 1700 | NON-CURRENT ASSETS |
| 2000 | CURRENT LIABILITIES |
| 2100 | INTEREST DEBTS |
| 2200 | MEMBERS SAVINGS AND DEPOSITS |
| 2300 | SHORT-TERM LOANS |
| 2400 | LONG-TERM LOANS |
| 2500 | UNPAID EXPENSES |
| 2600 | SUSPENDED INCOME |

(Full list: 43 account groups. See `api_accounting_groups.json` for complete data.)

---

## 10. Key Configuration Gaps Identified

1. **Loan products** — interest income ledger and management fee ledger are blank on all 5 products.
2. **Charges** — all 4 charge mappings have value = 0.
3. **Savings products** — only 1 product (DOWN PAYMENT) configured; no compulsory/voluntary/fixed/term deposit products.
4. **Interest rates** — single rate (3.5% monthly fixed) for 2026; no other rates configured.
5. **Membership policies** — only 1 policy (GROUP POLICY INDIVIDUAL).

---

## Test Database Note

The test database (`aimscams_enterprise_test` on `127.0.0.1:55440`) should mirror this configuration. It was verified as reachable by the guarded startup script but its contents were not independently queried (DPAPI-protected credentials prevented direct access from this shell). It is recommended to verify the test database contains the same configuration before running tests.
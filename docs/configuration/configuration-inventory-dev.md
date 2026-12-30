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

On 2026-12-26, product-specific interest income ledgers were saved in Settings → Products and read back through the authenticated app API. Product-level management fee percentage and ledger remain blank. The 5% loan management fee is configured as a product charge on ASSET FINANCING and BUSINESS LOAN, using income ledger 4101.

| Name | Interest Rate | Interest Income Ledger | Management Fee Ledger | Status |
|------|--------------|----------------------|----------------------|--------|
| ASSET FINANCING | 3.5% | 4001 · INTEREST INCOME ON ASSET LOAN | (blank) | Active |
| BUSINESS LOAN | 3.5% | 4004 · INTEREST INCOME ON BUSINESS LOAN | (blank) | Active |
| EMERGENCY LOAN | 3.5% | 4002 · INTEREST INCOME ON EMERGENCY LOAN | (blank) | Active |
| HOUSING LOAN | 3.5% | 4003 · INTEREST INCOME ON HOUSING LOAN | (blank) | Active |
| STAFF LOAN | 3.5% | 4005 · INTEREST INCOME ON STAFF LOAN | (blank) | Active |

**Remaining action:** The separate product-level management-fee fields are still blank on all five products. The 5% charge is saved on ASSET FINANCING and BUSINESS LOAN; other loan products do not have this charge assigned.

---

## 6. Savings Products (1)

| Name | Type | Min Balance | Status |
|------|------|-------------|--------|
| DOWN PAYMENT | Deposits | 0 | (none) |

---

## 7. Charges (4)

The loan management fee is configured as a **5% percentage charge** on ASSET FINANCING and BUSINESS LOAN. The other three charge values remain zero.
The 5% value was read back from the dev UI on both product charge rows. The earlier update was committed to both development and test; the test database readback remains pending because PostgreSQL stopped responding immediately afterward.

| Charge Name | Type | Component | Value | Income Ledger |
|-------------|------|-----------|-------|---------------|
| INSURANCE | Fee | Loan Amount | 0 | c2f93282-779f-4281-ab74-06380624beab |
| LOAN MANAGEMENT FEE | Percentage | Loan Amount | 5% (ASSET FINANCING and BUSINESS LOAN) | 3649af23-694f-4cd1-8e30-630fa8587709 |
| LOAN PENALTY | Penalty | Loan Amount | 0 | de023da7-de63-4099-bdf9-809a9aaa21df |
| LOAN RESTRUCTURING FEE | Fee | Loan Amount | 0 | a1d0cede-792c-4207-a95b-1ef98be5c356 |

**Remaining action:** Set approved values for INSURANCE, LOAN PENALTY, and LOAN RESTRUCTURING FEE in Settings → Charges.

---

## 8. Membership Policies (2)

Current authenticated app read-back returns two approved policies:

| Name | Code | Member Type | Status |
|------|------|-------------|--------|
| GROUP POLICY | GROUP-POLICY | Group | Approved |
| INDIVIDUAL | INDIVIDUAL | Individual | Approved |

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

(Full list: 43 account groups. See `OBSERVED_CONFIGURATION_SNAPSHOT_2026-12-26.md` for the full read-back list.)

---

## 10. Key Configuration Gaps Identified

1. **Loan products** — product-specific interest income ledgers are assigned. The separate product-level management-fee fields remain blank; ASSET FINANCING has a 5% loan management charge.
2. **Charges** — LOAN MANAGEMENT FEE is 5%; the other 3 charge mappings remain zero.
3. **Savings products** — only 1 product (DOWN PAYMENT) configured; no compulsory/voluntary/fixed/term deposit products.
4. **Interest rates** — single rate (3.5% monthly fixed) for 2026; no other rates configured.
5. **Membership policies** — 2 approved policies (Group and Individual); no additional policy requirement is specified.

---

## Test Database Note

The test database (`aimscams_enterprise_test` on `127.0.0.1:55440`) should mirror this configuration. It was verified as reachable by the guarded startup script but its contents were not independently queried (DPAPI-protected credentials prevented direct access from this shell). It is recommended to verify the test database contains the same configuration before running tests.
---

## 11. Supplemental configuration fields from app read-back

Read together with [the same-day observed configuration snapshot](OBSERVED_CONFIGURATION_SNAPSHOT_2026-12-26.md). These extra fields came from authenticated GET responses in the local app. The snapshot is supporting detail; this inventory remains the primary index for the dev configuration. No values were changed during this read-back.

### Accounting settings

| Field | Observed value |
|---|---|
| Currency | TZS |
| Currency format | `###,###.##` |
| Decimal places | 2 |
| Date format | `d-M-Y|dd-M-yy` |
| Time zone | UTC |
| Tax percentage field | 30 |
| Tax amount/threshold field | 100000000 |
| Country | Not set |
| Inter-branch ledger | Not set |
| Tax-rate rows | None returned |

The tax fields above are not evidence of an active tax rule. No tax-rate records were returned.

### Loan product settings

All five products are fixed at 3.5 per month, use reducing balance with equal installments, and repay charges, interest, and principal. Accrual is configured on the due date. Grace periods and notification counts were zero; optional switches were off. All five have product-specific interest income ledgers assigned. The separate product-level management-fee rate and ledger remain blank; the 5% charge row is configured for ASSET FINANCING.

| Product | Principal range | Term | Guarantors | Collateral |
|---|---:|---|---|---|
| ASSET FINANCING | 100,000–20,000,000 | 4–96 months | Others, minimum 2 | Others, ratio 150 |
| BUSINESS LOAN | 500,000–10,000,000 | 4–96 weeks | Others, minimum 2 | Others, ratio 150 |
| EMERGENCY LOAN | 50,000–10,000,000 | 1–24 months | Members, minimum 2 | Others, ratio 150 |
| HOUSING LOAN | 500,000–20,000,000 | 1–180 months | Members, minimum 2 | Others, ratio 150 |
| STAFF LOAN | 100,000–20,000,000 | 1–24 months | None | None |

ASSET FINANCING has the four original charge rows; BUSINESS LOAN now also has a 5% LOAN MANAGEMENT FEE row. The original rows use component Loan Amount and payment timing “Payment Upon Processing And Disbursement.” Payment on loan repayment is unset. The income-ledger IDs in section 7 correspond to 4201 Insurance Commision, 4101 LOAN MANAGEMENT FEE, 4104 LOAN PENALTY, and 4103 LOAN RESTRUCTURING FEE, respectively.

### Savings product details

DOWN PAYMENT is a Deposits product with minimum balance 0, minimum transaction 1, and maximum transaction 100,000,000. It is allowed as guarantor and collateral; it is not primary or multiple, has no interest payout, maps to ledger 2010 Down Payment, and has no charge rows. Adding charges on transfer is off.

### Chart-of-accounts groups and ledger coverage

The same-day app response contained 43 active account groups. The full group list is in the linked snapshot; section 9 above retains the top 15 from the inventory. The ledger response was large, so the linked snapshot records selected observed codes, including the four income ledgers used by charges. Its selected ledger list is not a full ledger export.

### Additional verified settings

- **Branches:** all four are active. Main Branch is default; Monday–Saturday 08:00–17:00 and Sunday closed. Its special dates are 2026-12-25 closed and 2026-12-31 08:00–13:00. Arusha is Monday–Saturday 08:00–17:00, Sunday closed, with no special dates. Dar es salaam is Monday–Friday 08:00–17:00, Saturday 08:00–13:00, Sunday closed, with no special dates. Mwanza is Monday–Saturday 08:00–17:00, Sunday closed, with no special dates.
- **Chart of accounts:** 43 active groups and 94 ledger accounts were returned.
- **Cash and bank accounts:** four entries returned: CRDB BANK, NMB BANK, Primary Cash, and Vault.
- **Loan provisioning:** no provisioning rules returned.
- **Posting controls:** interest accrual is disabled; penalty posting is disabled.
- **Membership policies:** two approved policies returned: GROUP POLICY (Group) and INDIVIDUAL (Individual).

### Evidence boundaries

The API read-back confirms the values it returned at capture time. It does not independently prove the PostgreSQL connection target. The dev DB identity and port stated at the top of this inventory come from the guarded startup verification recorded there. The test database remains unqueried and must be verified separately before relying on parity.

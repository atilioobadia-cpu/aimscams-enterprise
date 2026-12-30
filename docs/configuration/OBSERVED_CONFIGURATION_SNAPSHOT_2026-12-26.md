# AIMSCAMS observed configuration snapshot

**Captured:** 2026-12-26  
**Environment:** Local AIMSCAMS enterprise development app  
**Evidence source:** Authenticated read-only GET responses through the visible local app at `http://localhost:5173`.  
**Database identity limitation:** The app was reachable, but direct PostgreSQL ports (5432, 55440, 55441, 55442, 55445) were closed from this shell. The local cluster manifest names `aimscams_enterprise_dev` on port 55445, but this snapshot does not independently prove that the running API is connected to that database. Treat this as the app's currently served configuration, not a direct DB export.

This file is a sanitized working reference. It omits credentials, contact details, row IDs, user data, and audit timestamps. Verify environment and institution before reusing values elsewhere.

## Accounting settings

| Setting | Observed value |
|---|---|
| Institution key/name | `MFSLMFI` |
| Currency | `TZS` |
| Currency format | `###,###.##` |
| Decimal places | `2` |
| Date format | `d-M-Y|dd-M-yy` |
| Time zone | `UTC` |
| Tax percentage field | `30` |
| Tax amount/threshold field | `100000000` |
| Country | Not set |
| Inter-branch ledger | Not set |
| Tax rate rows | None returned |

The tax percentage and threshold fields do not establish an active tax rule. No tax-rate records were returned.

## Financial years

| Name | Prefix | Period | Active | Locked | Closed |
|---|---|---|---:|---:|---:|
| MFSLMFI | MFSLMFI | 2027-01-01 to 2027-12-31 | No | No | No |
| SIM FY 2026 | FY_2026_ | 2026-01-01 to 2026-12-31 | Yes | No | No |
| SIM FY 2025 | None | 2025-01-01 to 2025-12-31 | No | No | No |

## Loan products

Five active products were returned. Common configuration: fixed interest at 3.5 per month; reducing balance with equal installments; repayment strategy “Charges, Interest and Principal”; accrual configured on due date. Management fee rate, management fee ledger, and interest income ledger were unset for all five. Notification counts and grace periods were zero; other optional switches were off.

| Product | Principal range | Term | Guarantors | Collateral |
|---|---:|---|---|---|
| ASSET FINANCING | 100,000–20,000,000 | 4–96 months | Others, minimum 2 | Others, ratio 150 |
| BUSINESS LOAN | 500,000–10,000,000 | 4–96 weeks | Others, minimum 2 | Others, ratio 150 |
| EMERGENCY LOAN | 50,000–10,000,000 | 1–24 months | Members, minimum 2 | Others, ratio 150 |
| HOUSING LOAN | 500,000–20,000,000 | 1–180 months | Members, minimum 2 | Others, ratio 150 |
| STAFF LOAN | 100,000–20,000,000 | 1–24 months | None | None |

Only ASSET FINANCING returned configured charge rows. Each charge currently has value 0, component “Loan Amount,” and payment timing “Payment Upon Processing And Disbursement”; payment-on-repayment was unset.

| Charge | Legacy type | Income ledger |
|---|---|---|
| INSURANCE | Fee | 4201 · Insurance Commision |
| LOAN MANAGEMENT FEE | Percentage · 5% | 4101 · LOAN MANAGEMENT FEE |
| LOAN PENALTY | Penalty | 4104 · LOAN PENALTY |
| LOAN RESTRUCTURING FEE | Fee | 4103 · LOAN RESTRUCTURING FEE |

The ledger assignments above were read back after saving and no longer displayed N/A. The 5% management charge update reported success in both development and test; a post-update database readback is still pending because the local PostgreSQL connection dropped.

## Savings product

One product was returned:

| Product | Type | Min balance | Min / max transaction | Guarantor / collateral | Primary / multiple | Interest payout | Ledger |
|---|---|---:|---:|---|---|---|---|
| DOWN PAYMENT | Deposits | 0 | 1 / 100,000,000 | Allowed / allowed | No / No | No | 2010 · Down Payment |

Adding charges on transfer is off; no charge rows were returned.

## Interest rate setup

One rate was returned: **3.5% per month – Fixed**, frequency 1 month, effective 2026-01-01 through 2026-12-31.

## Chart of accounts groups

The app returned 43 active account groups. Top-level groups: Assets, Liabilities and Owners Equity, Capital Account, Incomes, and Expenses.

| Code | Group | Type |
|---:|---|---|
| 1000 | CASH AND CASH EQUIVALENTS | Asset |
| 1010 | TELLERS | Asset |
| 1100 | SHORT TERM INVESTMENTS | Asset |
| 1200 | TOTAL LOANS | Asset |
| 1300 | CUMULATIVE LOAN LOSSES | Asset |
| 1400 | INTEREST AND EXPECTED FEES | Asset |
| 1500 | CURRENT ASSETS | Asset |
| 1600 | LONG - TERM INVESTMENTS | Asset |
| 1700 | NON-CURRENT ASSETS | Asset |
| 2000 | CURRENT LIABILITIES | Liability |
| 2100 | INTEREST DEBTS | Liability |
| 2200 | MEMBERS SAVINGS AND DEPOSITS | Liability |
| 2300 | SHORT - TERM LOANS | Liability |
| 2400 | LONG - TERM LOANS | Liability |
| 2500 | UNPAID EXPENSES | Liability |
| 2600 | SUSPENDED INCOME | Liability |
| 2700 | POSTPONED SUBSIDIES | Liability |
| 3000 | MEMBERS SHARES | Equity |
| 3100 | PROFIT/ LOSS | Equity |
| 3200 | ACCUMULATION OF PROFIT / LOSS FOR THE RELEVANT YEAR | Equity |
| 3300 | ACCUMULATION OF PROFIT / LOSS FOR THE PAST YEARS | Equity |
| 3400 | CHANGE OF OWNER'S EQUITY | Equity |
| 4000 | INTEREST INCOME | Income |
| 4100 | OTHER INCOME FROM LOANS | Income |
| 4200 | OTHER INCOME | Income |
| 4300 | INCOME TO GENERATE INVESTMENTS | Income |
| 4400 | SUBSIDIES | Income |
| 4500 | OTHER REVENUES | Income |
| 5000 | LOAN EXPENSES | Expense |
| 5100 | HR & DEVELOPMENT | Expense |
| 5200 | ADMINISTRATIVE COSTS | Expense |
| 5300 | BUSINESS COSTS | Expense |
| 5400 | EQUIPMENT COSTS | Expense |
| 5500 | OTHER COSTS | Expense |
| 5600 | OFFICE COSTS | Expense |
| 5700 | ESTATE EXPENSES | Expense |
| 5800 | TRAVEL COSTS | Expense |
| 5900 | SYSTEM COSTS | Expense |

The five top-level groups have no codes in the returned data. All groups were active.

## Ledger observations

The ledger endpoint returned a large list. Selected codes observed in the response and relevant to the current work:

- Cash/bank: 1001 Wakandi; 1002 Cash on Hand; 1003 BANK CRDB; 1005 BANK NMB; 1011 Teller 2; 1012 Teller 1.
- Loan receivables: 1201 Asset Loan; 1202 Emergency Loan; 1203 Business Loan; 1204 Housing Loan; 1205 Staff Loan; 1206 Suspense on Loan.
- Other assets: 1501 Prepaid Corporate Tax; 1502 Loan Processing Fees Receivable; 1503 Staff Advances/Receivables; 1504 Prepaid Expenses; 1505 Interest Receivable; 1701–1707 furniture, office equipment, motorbikes, GPS trackers, safe/cabinets, software licenses, and leasehold improvements.
- Liabilities: 2001 Tax Payable (Current tax liabilities); 2002 Wakandi Charges; 2003 Insurance premiums; 2004 Overpayments; 2005 Accounts Payable; 2006 Staff Salaries Payable; 2007 Interest Payable to Lenders; 2008 Deferred Loan Income; 2009 Accrued Expenses; 2010 Down Payment; 2011 Tax Payable; 2401 Long-term Loans from Lenders; 2501 Accumulated depreciation.
- Income: 4101 Loan Management Fee; 4102 Device Tracking Fee; 4103 Loan Restructuring Fee; 4104 Loan Penalty; 4201 Insurance Commision; 4202 Income from Sale of Repossessed Assets; 4203 Subscription Fees; 4204 Other Operational Income.
- Other observed codes: 3101 Profit and Loss A/C; 3401 Bad and Doubtful Debts Provision/Education Fund (duplicate name/code observations were present in the response).

This is a selected list, not a complete ledger export. Use the chart-of-accounts UI/API for a current full inventory. A prior register recorded 94 active ledgers, but that count was not independently re-counted in this session.

## Not checked in this snapshot

The following configuration areas were not read back in this session: branch and branch-hour settings; teller/cashbox setup; bank accounts; user/role/branch access; approval limits and workflows; charge/tax configuration beyond the product charges and tax-rate endpoint; journal/posting mappings; provisioning and institution identity records; notifications; and other module-specific settings. Do not treat the snapshot as exhaustive for those areas.

## How to refresh safely

1. Start the intended local stack and verify the effective database name/port from the API or guarded startup tooling.
2. Read settings through the authenticated app or read-only APIs and record the environment and date.
3. Confirm institution identity before applying any setting.
4. Keep passwords, connection strings, tokens, personal data, and raw transaction rows out of this file.
5. Record only values that were actually read back; mark unavailable or unverified sections explicitly.

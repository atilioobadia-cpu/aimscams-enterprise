# COA and journal contract inventory (Phase 1, read-only)

**Date:** 2026-12-11
**Database:** aimscams_enterprise_dev on PostgreSQL 55441
**Source:** Read-only queries against the running WSL database

## Summary

- 39 COA groups, 94 active ledgers
- 6 group types: Asset (1 group, 0 ledgers), Assets (9 groups, 24 ledgers), Capital Account (5 groups, 10 ledgers), Expenses (10 groups, 34 ledgers), Incomes (6 groups, 13 ledgers), Liabilities and Owners Equity (8 groups, 13 ledgers)
- 4 cash-bank accounts exist
- No transactions or journals posted yet

## Group type variation (needs review)

| GroupType (as stored) | Groups | Ledgers | Notes |
|---|---|---|---|
| Asset | 1 | 0 | Singular; appears to be an empty container group |
| Assets | 9 | 24 | Plural; contains all asset sub-groups |
| Capital Account | 5 | 10 | Equity-type groups |
| Expenses | 10 | 34 | All expense sub-groups |
| Incomes | 6 | 13 | All income sub-groups |
| Liabilities and Owners Equity | 8 | 13 | Liability groups |

The singular "Asset" vs plural "Assets" distinction needs resolution. The "Asset" group has 0 ledgers and may be redundant.

## Ledger inventory by group type

### Assets (24 ledgers)

Cash and cash equivalents:
- 1001 Wakandi
- 1002 Cash on Hand
- 1003 BANK CRDB
- 1005 BANK NMB

Tellers:
- 1011 Teller 2
- 1012 Teller 1

Short-term investments:
- 1100 SHORT TERM INVESTMENTS

Total loans (loan portfolio):
- 1201 ASSET LOAN
- 1202 EMERGENCY LOAN
- 1203 BUSINESS LOAN
- 1204 HOUSING LOAN
- 1205 STAFF LOAN
- 1206 SUSPENSE ON LOAN

Cumulative loan losses:
- 1300 CUMULATIVE LOAN LOSSES

Interest and expected fees:
- 1400 INTEREST AND EXPECTED FEES

Current assets:
- 1501 Prepaid Corporate Tax
- 1502 Loan Processing Fees Receivable
- 1503 Staff Advances/Receivables
- 1504 Prepaid Expenses
- 1505 Interest Receivable

Long-term investments:
- 1600 LONG-TERM INVESTMENTS

Non-current assets:
- 1701 Furniture & Fittings
- 1702 Office Equipment
- 1703 Motorbikes for Agents
- 1704 GPS Trackers
- 1705 Fireproof Safe & Cabinets
- 1706 Software Licenses
- 1707 Leasehold Improvements

### Capital Account (10 ledgers)

- 3000 MEMBERS SHARES
- 3101 PROFIT AND LOSS A/C
- 3200 ACCUMULATION OF PROFIT/LOSS FOR THE RELEVANT YEAR
- 3300 ACCUMULATION OF PROFIT/LOSS FOR THE PAST YEARS
- 3401 Education Fund (duplicate code with Bad And Doubtful Debts Provision)
- 3401 Bad And Doubtful Debts Provision (duplicate code 3401)
- 3402 Statutory Reserve Funds
- 3403 Share Transfer Fund
- 3404 Share Capital
- 3405 Retained Earning
- 3406 Grants
- 3407 Insurance Fund
- 3408 Revaluation Reserves

Note: Code 3401 is used by two different ledgers (Education Fund and Bad And Doubtful Debts Provision). This is a data quality issue that needs review.

### Incomes (13 ledgers)

Interest income:
- 4001 INTEREST INCOME ON ASSET LOAN
- 4002 INTEREST INCOME ON EMERGENCY LOAN
- 4003 INTEREST INCOME ON HOUSING LOAN
- 4004 INTEREST INCOME ON BUSINESS LOAN
- 4005 INTEREST INCOME ON STAFF LOAN

Other income from loans:
- 4101 LOAN MANAGEMENT FEE
- 4102 DEVICE TRACKING FEE
- 4103 LOAN RESTRUCTURING FEE
- 4104 LOAN PENALTY

Other income:
- 4201 Insurance Commision
- 4202 Income from Sale of Repossessed Assets
- 4203 Subscription Fees
- 4204 Other Operational Income

Other revenues:
- 4300 INCOME TO GENERATE INVESTMENTS
- 4400 SUBSIDIES
- 4500 OTHER REVENUES

### Liabilities and Owners Equity (13 ledgers)

Current liabilities:
- 2001 Tax Payable (Current tax liabilities)
- 2002 Wakandi Charges
- 2003 Insurance premiums
- 2004 Overpayments
- 2005 Accounts Payable
- 2006 Staff Salaries Payable
- 2007 Interest Payable to Lenders
- 2008 Deferred Loan Income
- 2009 Accrued Expenses
- 2010 Down Payment
- 2011 Tax Payable

Long-term loans:
- 2401 Long-term Loans from Lenders

Unpaid expenses:
- 2501 Accumulated depreciation

### Expenses (34 ledgers)

Loan expenses:
- 5001 Tracker Device Purchase & Installation
- 5002 Field Transport (Loan Monitoring)
- 5003 Loan Loss Provision
- 5004 Write-off - Bad Loans
- 5005 Fuel - Motorbikes

HR & Development:
- 5101 Subscriptions
- 5102 Training & Team Building
- 5103 Consultancy Fees
- 5104 Director's Fees
- 5105 Volunteers/Ambassadors Stipends
- 5106 NHIF Medical Insurance
- 5107 Repairs & Maintenance
- 5108 Board Expenses
- 5109 Tea/Coffee & Staff Meals

Administrative costs:
- 5201 Salaries & Wages - All Staff
- 5202 Rent
- 5203 Utilities (Electricity, Water)
- 5204 Internet & Communications
- 5205 Stationery & Printing
- 5206 Cleaning Services
- 5207 Advertising & Promotion
- 5208 Office Supplies
- 5209 Professional Fees
- 5210 Insurance
- 5211 License & Regulatory Fees
- 5212 Software Subscription & Maintenance
- 5213 Current year depreciation
- 5214 Travelling Allowance and Accomodation
- 5215 Marketing and Advertisement
- 5216 NSSF Contribution
- 5217 S/Duty Lease

Equipment costs:
- 5401 Current year depreciation

Other costs:
- 5501 Wakandi Fees
- 5502 BANK CHARGES

## Event-to-ledger mapping (preliminary, based on code inspection)

| Event | Expected debit | Expected credit | Ledger codes involved |
|---|---|---|---|
| Loan disbursement (principal) | Loan Receivable (1201-1205) | Cash/Bank (1002-1005) | 120x, 100x |
| Loan disbursement (management fee) | Cash/Bank | Management Fee Income (4101) | 100x, 4101 |
| Repayment - principal | Cash/Bank | Loan Receivable (1201-1205) | 100x, 120x |
| Repayment - interest | Cash/Bank | Interest Income (4001-4005) | 100x, 400x |
| Repayment - charges | Cash/Bank | Fee Income (4101-4104) | 100x, 410x |
| Repayment - penalty | Cash/Bank | Penalty Income (4104) | 100x, 4104 |
| Interest accrual | Interest Receivable (1505) | Interest Income (4001-4005) | 1505, 400x |
| Interest recalculation (reversal) | Interest Income (4001-4005) | Interest Receivable (1505) | 400x, 1505 |
| Write-off - principal | Loan Loss Provision (5003) | Loan Receivable (1201-1205) | 5003, 120x |
| Write-off - interest | Loan Loss Provision (5003) | Interest Receivable (1505) | 5003, 1505 |
| Recovery | Cash/Bank | Recovery Income (not yet mapped) | 100x, TBD |
| Provision | Provision Expense (5003) | Provision Liability (TBD) | 5003, TBD |
| Overpayment refund | Overpayments (2004) | Cash/Bank (1002-1005) | 2004, 100x |
| Savings deposit | Cash/Bank | Savings Liability (2200) | 100x, 2200 |
| Savings withdrawal | Savings Liability (2200) | Cash/Bank (1002-1005) | 2200, 100x |
| Guarantor fund blocking | No journal entry (restriction only) | Blocked amount tracked on SavingsAccount.BlockedAmountMinorUnits | N/A |

## Data quality issues identified

1. **Duplicate ledger code 3401** ? "Education Fund" and "Bad And Doubtful Debts Provision" share code 3401
2. **Singular "Asset" group** ? 1 group with 0 ledgers (may be redundant)
3. **Suspended Income (2600)** ? classified under "Liabilities and Owners Equity" but may be an income account
4. **Current year depreciation** ? appears twice (5213 in ADMINISTRATIVE COSTS and 5401 in EQUIPMENT COSTS)
5. **No ManagementFeeLedgerId** set on any loan product

## Notes

- All 94 ledgers are active
- No transactions or journals have been posted (empty database)
- The COA is preserved as-is (OD-002: no duplicate accounts)
- Ledger-to-event mapping above is preliminary based on code inspection; runtime verification pending
- The singular/plural group type variation ("Asset" vs "Assets") is a display issue addressed in the COA page fix

# Configuration seed provenance

Task: `AIMSCAMS-ENTERPRISE-CONFIG-SEED-2026-11-26-01`

## Owner decision and authority

The owner recorded on 2026-11-26 that the setup/configuration values in the governed corpus were generated for AIMSCams in a hosted staging/testing instance, are not copies of live Wakandi records, and are approved for Enterprise seeding. Member, client, customer, staff, user, tenant, personal, member-balance and transaction data remain excluded.

Follow-up owner decisions applied to this implementation:

- Seed the complete approved categories first; staging browser inspection resolves missing details later.
- Resolve source conflicts with detailed rows and forms: `PROD:75` for `STAFF LOAN` (`Staff Loans`), the Edit Branch form hours for a later branch package (`08:00`–`17:00`), and the transcribed COA headings for 38 coded subgroups.
- Inspect staging before any schema decision for gaps; do not invent fields or mappings.
- Treat `N.A.` as null or omit. Leave nullable fields unset and skip non-required fields. Do not substitute zero, false or empty strings unless that is the existing schema default.
- On 2026-11-26 the owner approved the exact savings-product row observed in read-only staging evidence `C1`–`C18`. The generated account number in `C19` is evidence only and remains excluded. All other unresolved setup fields remain deferred.

## Manifest

- Path: `C:\Users\atili\AppData\Local\Temp\aimscams-seed-manifest-2026-11-26.md`
- SHA-256: `39D1FA57F23016100FDEB36B3328770349F991D15AB24744B3BDAFA5F4920C62`
- Extraction basis: owner confirmation for `ses_de8a28715ffe5gjx5c4gnb3fZi`; read-only; no live Wakandi access.
- The manifest was not modified. It remains outside the repository and is referenced here only as evidence.

## Source legend

All source paths are under `C:\Users\atili\aimscams-source\docs\cams-intelligence\`.

| Short | Full path | Evidence IDs |
|---|---|---|
| `PROD` | `Settings\Products\v3-settings-products.md` | `WKD-UI-0034`, `INV-W-135`, `WKD-B2-A11Y-40` |
| `ACC` | `Settings\Accounting\v3-settings-accounting.md` | `WKD-UI-0032`, `INV-W-133`, `WKD-B2-A11Y-38` |
| `ROLE` | `Settings\Roles\v3-settings-roles.md` | `WKD-UI-0038`, `INV-W-139`, `WKD-B2-A11Y-44`, `OQ-085` |
| `COA` | `Accounting\Charts-of-Accounts\v3-coa.md` | `WKD-UI-0019`, `INV-W-119`–`INV-W-120`, `WKD-B2-A11Y-25` |
| `STAGING` | `docs/replication/SEED_CONFIGURATION_STAGING_EVIDENCE.md` | `C1`–`C18` for the approved savings-product row; `C19` is evidence only; `B1`–`B7` branch evidence; `D1`–`D5` fee and policy evidence; `A1`–`A8` accounting evidence |

## Implementation path

- Definitions: `backend/Seeding/ConfigurationSeedData.cs`
- Idempotent seeder: `backend/Seeding/ConfigurationSeeder.cs`
- Explicit command: `dotnet run --project backend -- --seed-configuration <institution-id>`
- The command is refused in `Production`. It is an explicit CLI operation; there is no automatic startup seed and no HTTP endpoint.
- Existing rows are matched by stable keys and never updated. All inserts are saved once through `EnterpriseDbContext.SaveChangesAsync`. No raw SQL, migration, schema change or direct database write is used.
- Stable keys: loan product name; COA group code; COA ledger group plus code plus name; cash/bank account number; financial year label plus start plus end; savings product institution plus name; role normalized name.
- Role names are seeded only when the user store is non-empty, so `FirstAdministrator` can still bootstrap `Admin` in an empty store.

## Included rows

With the user store empty, the first seed creates `144` rows: `5` loan products + `38` COA groups + `94` COA ledgers + `4` cash/bank accounts + `2` financial years + `1` savings product. The `17` role names are conditional and are created only when the user store is non-empty; with roles included the first seed would create `161` rows. Repeating the seed creates no duplicate rows and updates no existing row.

### Loan products

Target: `LoanProduct.*`. Evidence: `WKD-UI-0034`, `INV-W-135`, `WKD-B2-A11Y-40`. Every non-`N.A.` cell below is `VERIFIED`.

| Field | Target | ASSET FINANCING | EMERGENCY LOAN | STAFF LOAN | BUSINESS LOAN | HOUSING LOAN | Source | Classification |
|---|---|---|---|---|---|---|---|---|
| Name | `.Name` | ASSET FINANCING | EMERGENCY LOAN | STAFF LOAN | BUSINESS LOAN | HOUSING LOAN | PROD:24–28 | VERIFIED |
| Status | `.Status` | Active | Active | Active | Active | Active | PROD:74 | VERIFIED |
| Loan type | `.LoanType` | Business Individual Loans | Emergency Loans | Staff Loans | Business Individual Loans | Housing Microfinance Loans | PROD:75 | VERIFIED; owner resolved conflict with `POL:40` |
| Minimum amount | `.MinimumLoanAmount` | 100,000.00 | 50,000.00 | 100,000.00 | 500,000.00 | 500,000.00 | PROD:77 | VERIFIED |
| Maximum amount | `.MaximumLoanAmount` | 20,000,000.00 | 10,000,000.00 | 20,000,000.00 | 10,000,000.00 | 20,000,000.00 | PROD:78 | VERIFIED |
| Tenure | `.TenureMin`, `.TenureMax`, `.TenureUnit` | 4 / 96 / Months | 1 / 24 / Months | 1 / 24 / Months | 4 / 96 / Weeks | 1 / 180 / Months | PROD:79 | VERIFIED |
| Grace period | `.GracePeriod` | N.A. | N.A. | N.A. | N.A. | N.A. | PROD:80 | UNKNOWN; omitted, schema default retained |
| Interest on grace period | `.InterestOnGracePeriod` | No | No | No | No | No | PROD:81 | VERIFIED |
| Multipliers | `.MultiplierOnSavings`, `.MultiplierOnShares` | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 | PROD:82–83 | VERIFIED |
| Notification days | `.BeforeDueDateNotificationDays`, `.OverDueDateNotificationDays`, `.AfterDefaultNotificationDays` | 0 | 0 | 0 | 0 | 0 | PROD:84, 86, 88 | VERIFIED |
| Arrears and NPA days | `.GracePeriodBeforeArrear`, `.DaysBeforeNPA` | 0 | 0 | 0 | 0 | 0 | PROD:85, 87 | VERIFIED |
| Provisioning | `.LoanProvisioning` | N.A. | N.A. | N.A. | N.A. | N.A. | PROD:89 | UNKNOWN; omitted, null retained |
| Multiple disbursements | `.EnableMultipleDisbursements` | No | No | No | No | No | PROD:90 | VERIFIED |
| Multiple loans | `.EnableMultipleLoans` | N.A. | N.A. | N.A. | N.A. | N.A. | PROD:91 | UNKNOWN; omitted, schema default retained |
| Quick loan | `.QuickLoan` | No | No | No | No | No | PROD:92 | VERIFIED |
| Exclude holidays on arrears | `.ExcludeHolidaysOnArrears` | No | No | No | No | No | PROD:93 | VERIFIED |
| Rate | `.InterestRate`, `.InterestRateType` | 3.5 / Fixed | 3.5 / Fixed | 3.5 / Fixed | 3.5 / Fixed | 3.5 / Fixed | PROD:94 | VERIFIED |
| Calculation method | `.InterestRateCalculationMethod` | Reducing Balance With Equal Installment | Reducing Balance With Equal Installment | Reducing Balance With Equal Installment | Reducing Balance With Equal Installment | Reducing Balance With Equal Installment | PROD:95 | VERIFIED |
| Configuration | `.ConfigureType`, `.AccrualInterestCalculationTerm` | Accrual / On Due Date | Accrual / On Due Date | Accrual / On Due Date | Accrual / On Due Date | Accrual / On Due Date | PROD:97–98 | VERIFIED |
| Yearly interest | `.FixedYearlyInterest` | No | No | No | No | No | PROD:96 | VERIFIED |
| Repayment strategy | `.RepaymentStrategy` | Charges, Interest and Principal | Charges, Interest and Principal | Charges, Interest and Principal | Charges, Interest and Principal | Charges, Interest and Principal | PROD:101 | VERIFIED |
| Advance payments adjustment | `.AdvancePaymentsAdjustment` | Adjust Next Installment | Adjust Next Installment | Adjust Next Installment | Adjust Next Installment | Adjust Next Installment | PROD:103 | VERIFIED |
| Guarantors | `.Guarantors` | Others | Members | N.A. | Others | Members | PROD:108 | VERIFIED; `N.A.` omitted, schema default retained for STAFF LOAN |
| Minimum guarantors | `.MinimumGuarantors` | 2 | 2 | N.A. | 2 | 2 | PROD:109 | VERIFIED; `N.A.` omitted, schema default retained for STAFF LOAN |
| Collateral type | `.CollateralType` | Others | Others | N.A. | Others | Others | PROD:110 | VERIFIED; `N.A.` omitted, schema default retained for STAFF LOAN |
| Collateral ratio | `.CollateralRatio` | 150 | 150 | N.A. | 150 | 150 | PROD:111 | VERIFIED; `N.A.` omitted, schema default retained for STAFF LOAN |

Product-level rate assignments are recorded on `LoanProduct.InterestRate` only. There are no standalone `InterestRate` rows.

`ConfigurationSeedData.Source` uses the aggregate notation `PROD:<product row>,72-111`: the first number identifies the named product row and `72-111` identifies the shared field block transcribed in the table above. The field-level citations in this table are authoritative.

### COA groups

Target: `CoaGroup.Code`, `.Name`, `.GroupType`. Evidence: `WKD-UI-0019`, `INV-W-119`–`INV-W-120`, `WKD-B2-A11Y-25`. All rows below are `VERIFIED` structural headings. The owner-directed `GroupType` values are the exact documented section headings; the existing `CoaService.GroupTypes` validation is intentionally not used because it uses singular labels that do not match the governed values. The 38 coded subgroups are used in preference to the conflicting "34 subgroups" statement in `COA:15`, per owner decision.

| Code | Name | `GroupType` | Source | Target | Classification |
|---|---|---|---|---|---|
| 1000 | CASH AND CASH EQUIVALENTS | Assets | COA:45 | `CoaGroup.*` | VERIFIED |
| 1010 | TELLERS | Assets | COA:53 | `CoaGroup.*` | VERIFIED |
| 1100 | SHORT TERM INVESTMENTS | Assets | COA:59 | `CoaGroup.*` | VERIFIED |
| 1200 | TOTAL LOANS | Assets | COA:62 | `CoaGroup.*` | VERIFIED |
| 1300 | CUMULATIVE LOAN LOSSES | Assets | COA:72 | `CoaGroup.*` | VERIFIED |
| 1400 | INTEREST AND EXPECTED FEES | Assets | COA:75 | `CoaGroup.*` | VERIFIED |
| 1500 | CURRENT ASSETS | Assets | COA:78 | `CoaGroup.*` | VERIFIED |
| 1600 | LONG-TERM INVESTMENTS | Assets | COA:87 | `CoaGroup.*` | VERIFIED |
| 1700 | NON-CURRENT ASSETS | Assets | COA:90 | `CoaGroup.*` | VERIFIED |
| 2000 | CURRENT LIABILITIES | Liabilities and Owners Equity | COA:103 | `CoaGroup.*` | VERIFIED |
| 2100 | INTEREST DEBTS | Liabilities and Owners Equity | COA:118 | `CoaGroup.*` | VERIFIED |
| 2200 | MEMBERS SAVINGS AND DEPOSITS | Liabilities and Owners Equity | COA:121 | `CoaGroup.*` | VERIFIED |
| 2300 | SHORT-TERM LOANS | Liabilities and Owners Equity | COA:124 | `CoaGroup.*` | VERIFIED |
| 2400 | LONG-TERM LOANS | Liabilities and Owners Equity | COA:127 | `CoaGroup.*` | VERIFIED |
| 2500 | UNPAID EXPENSES | Liabilities and Owners Equity | COA:132 | `CoaGroup.*` | VERIFIED |
| 2600 | SUSPENDED INCOME | Liabilities and Owners Equity | COA:137 | `CoaGroup.*` | VERIFIED |
| 2700 | POSTPONED SUBSIDIES | Liabilities and Owners Equity | COA:140 | `CoaGroup.*` | VERIFIED |
| 3000 | MEMBERS SHARES | Capital Account | COA:145 | `CoaGroup.*` | VERIFIED |
| 3100 | PROFIT/LOSS | Capital Account | COA:148 | `CoaGroup.*` | VERIFIED |
| 3200 | ACCUMULATION OF PROFIT/LOSS FOR THE RELEVANT YEAR | Capital Account | COA:153 | `CoaGroup.*` | VERIFIED |
| 3300 | ACCUMULATION OF PROFIT/LOSS FOR THE PAST YEARS | Capital Account | COA:156 | `CoaGroup.*` | VERIFIED |
| 3400 | CHANGE OF OWNER'S EQUITY | Capital Account | COA:159 | `CoaGroup.*` | VERIFIED |
| 4000 | INTEREST INCOME | Incomes | COA:174 | `CoaGroup.*` | VERIFIED |
| 4100 | OTHER INCOME FROM LOANS | Incomes | COA:183 | `CoaGroup.*` | VERIFIED |
| 4200 | OTHER INCOME | Incomes | COA:191 | `CoaGroup.*` | VERIFIED |
| 4300 | INCOME TO GENERATE INVESTMENTS | Incomes | COA:199 | `CoaGroup.*` | VERIFIED |
| 4400 | SUBSIDIES | Incomes | COA:202 | `CoaGroup.*` | VERIFIED |
| 4500 | OTHER REVENUES | Incomes | COA:205 | `CoaGroup.*` | VERIFIED |
| 5000 | LOAN EXPENSES | Expenses | COA:210 | `CoaGroup.*` | VERIFIED |
| 5100 | HR & DEVELOPMENT | Expenses | COA:219 | `CoaGroup.*` | VERIFIED |
| 5200 | ADMINISTRATIVE COSTS | Expenses | COA:232 | `CoaGroup.*` | VERIFIED |
| 5300 | BUSINESS COSTS | Expenses | COA:253 | `CoaGroup.*` | VERIFIED |
| 5400 | EQUIPMENT COSTS | Expenses | COA:256 | `CoaGroup.*` | VERIFIED |
| 5500 | OTHER COSTS | Expenses | COA:261 | `CoaGroup.*` | VERIFIED |
| 5600 | OFFICE COSTS | Expenses | COA:267 | `CoaGroup.*` | VERIFIED |
| 5700 | ESTATE EXPENSES | Expenses | COA:270 | `CoaGroup.*` | VERIFIED |
| 5800 | TRAVEL COSTS | Expenses | COA:273 | `CoaGroup.*` | VERIFIED |
| 5900 | SYSTEM COSTS | Expenses | COA:276 | `CoaGroup.*` | VERIFIED |

### COA ledgers

Target: `CoaLedger.Code`, `.Name`, `.GroupId` via the coded parent group above. Evidence: `WKD-UI-0019`, `INV-W-119`–`INV-W-120`, `WKD-B2-A11Y-25`. All rows below are `VERIFIED` structural labels. Balance figures and dates are excluded per `COA:357`. Code `3401` is retained twice, per the transcribed rows and owner decision.

| Code | Name | Parent code | Source | Target | Classification |
|---|---|---|---|---|---|
| 1001 | Wakandi | 1000 | COA:48 | `CoaLedger.*` | VERIFIED |
| 1002 | Cash on Hand | 1000 | COA:49 | `CoaLedger.*` | VERIFIED |
| 1003 | BANK CRDB | 1000 | COA:50 | `CoaLedger.*` | VERIFIED |
| 1005 | BANK NMB | 1000 | COA:51 | `CoaLedger.*` | VERIFIED |
| 1011 | Teller 2 | 1010 | COA:56 | `CoaLedger.*` | VERIFIED |
| 1012 | Teller 1 | 1010 | COA:57 | `CoaLedger.*` | VERIFIED |
| 1201 | ASSET LOAN | 1200 | COA:65 | `CoaLedger.*` | VERIFIED |
| 1202 | EMERGENCY LOAN | 1200 | COA:66 | `CoaLedger.*` | VERIFIED |
| 1203 | BUSINESS LOAN | 1200 | COA:67 | `CoaLedger.*` | VERIFIED |
| 1204 | HOUSING LOAN | 1200 | COA:68 | `CoaLedger.*` | VERIFIED |
| 1205 | STAFF LOAN | 1200 | COA:69 | `CoaLedger.*` | VERIFIED |
| 1206 | SUSPENSE ON LOAN | 1200 | COA:70 | `CoaLedger.*` | VERIFIED |
| 1501 | Prepaid Corporate Tax | 1500 | COA:81 | `CoaLedger.*` | VERIFIED |
| 1502 | Loan Processing Fees Receivable | 1500 | COA:82 | `CoaLedger.*` | VERIFIED |
| 1503 | Staff Advances/Receivables | 1500 | COA:83 | `CoaLedger.*` | VERIFIED |
| 1504 | Prepaid Expenses | 1500 | COA:84 | `CoaLedger.*` | VERIFIED |
| 1505 | Interest Receivable | 1500 | COA:85 | `CoaLedger.*` | VERIFIED |
| 1701 | Furniture & Fittings | 1700 | COA:93 | `CoaLedger.*` | VERIFIED |
| 1702 | Office Equipment | 1700 | COA:94 | `CoaLedger.*` | VERIFIED |
| 1703 | Motorbikes for Agents | 1700 | COA:95 | `CoaLedger.*` | VERIFIED |
| 1704 | GPS Trackers | 1700 | COA:96 | `CoaLedger.*` | VERIFIED |
| 1705 | Fireproof Safe & Cabinets | 1700 | COA:97 | `CoaLedger.*` | VERIFIED |
| 1706 | Software Licenses | 1700 | COA:98 | `CoaLedger.*` | VERIFIED |
| 1707 | Leasehold Improvements | 1700 | COA:99 | `CoaLedger.*` | VERIFIED |
| 2001 | Tax Payable (Current tax liabilities) | 2000 | COA:106 | `CoaLedger.*` | VERIFIED |
| 2002 | Wakandi Charges | 2000 | COA:107 | `CoaLedger.*` | VERIFIED |
| 2003 | Insurance premiums | 2000 | COA:108 | `CoaLedger.*` | VERIFIED |
| 2004 | Overpayments | 2000 | COA:109 | `CoaLedger.*` | VERIFIED |
| 2005 | Accounts Payable | 2000 | COA:110 | `CoaLedger.*` | VERIFIED |
| 2006 | Staff Salaries Payable | 2000 | COA:111 | `CoaLedger.*` | VERIFIED |
| 2007 | Interest Payable to Lenders | 2000 | COA:112 | `CoaLedger.*` | VERIFIED |
| 2008 | Deferred Loan Income | 2000 | COA:113 | `CoaLedger.*` | VERIFIED |
| 2009 | Accrued Expenses | 2000 | COA:114 | `CoaLedger.*` | VERIFIED |
| 2010 | Down Payment | 2000 | COA:115 | `CoaLedger.*` | VERIFIED |
| 2011 | Tax Payable | 2000 | COA:116 | `CoaLedger.*` | VERIFIED |
| 2401 | Long-term Loans from Lenders | 2400 | COA:130 | `CoaLedger.*` | VERIFIED |
| 2501 | Accumulated depreciation | 2500 | COA:135 | `CoaLedger.*` | VERIFIED |
| 3101 | PROFIT AND LOSS A/C | 3100 | COA:151 | `CoaLedger.*` | VERIFIED |
| 3401 | Education Fund | 3400 | COA:162 | `CoaLedger.*` | VERIFIED; duplicate code retained |
| 3401 | Bad And Doubtful Debts Provision | 3400 | COA:163 | `CoaLedger.*` | VERIFIED; duplicate code retained |
| 3402 | Statutory Reserve Funds | 3400 | COA:164 | `CoaLedger.*` | VERIFIED |
| 3403 | Share Transfer Fund | 3400 | COA:165 | `CoaLedger.*` | VERIFIED |
| 3404 | Share Capital | 3400 | COA:166 | `CoaLedger.*` | VERIFIED |
| 3405 | Retained Earning | 3400 | COA:167 | `CoaLedger.*` | VERIFIED |
| 3406 | Grants | 3400 | COA:168 | `CoaLedger.*` | VERIFIED |
| 3407 | Insurance Fund | 3400 | COA:169 | `CoaLedger.*` | VERIFIED |
| 3408 | Revaluation Reserves | 3400 | COA:170 | `CoaLedger.*` | VERIFIED |
| 4001 | INTEREST INCOME ON ASSET LOAN | 4000 | COA:177 | `CoaLedger.*` | VERIFIED |
| 4002 | INTEREST INCOME ON EMERGENCY LOAN | 4000 | COA:178 | `CoaLedger.*` | VERIFIED |
| 4003 | INTEREST INCOME ON HOUSING LOAN | 4000 | COA:179 | `CoaLedger.*` | VERIFIED |
| 4004 | INTEREST INCOME ON BUSINESS LOAN | 4000 | COA:180 | `CoaLedger.*` | VERIFIED |
| 4005 | INTEREST INCOME ON STAFF LOAN | 4000 | COA:181 | `CoaLedger.*` | VERIFIED |
| 4101 | LOAN MANAGEMENT FEE | 4100 | COA:186 | `CoaLedger.*` | VERIFIED |
| 4102 | DEVICE TRACKING FEE | 4100 | COA:187 | `CoaLedger.*` | VERIFIED |
| 4103 | LOAN RESTRUCTURING FEE | 4100 | COA:188 | `CoaLedger.*` | VERIFIED |
| 4104 | LOAN PENALTY | 4100 | COA:189 | `CoaLedger.*` | VERIFIED |
| 4201 | Insurance Commision | 4200 | COA:194 | `CoaLedger.*` | VERIFIED |
| 4202 | Income from Sale of Repossessed Assets | 4200 | COA:195 | `CoaLedger.*` | VERIFIED |
| 4203 | Subscription Fees | 4200 | COA:196 | `CoaLedger.*` | VERIFIED |
| 4204 | Other Operational Income | 4200 | COA:197 | `CoaLedger.*` | VERIFIED |
| 5001 | Tracker Device Purchase & Installation | 5000 | COA:213 | `CoaLedger.*` | VERIFIED |
| 5002 | Field Transport (Loan Monitoring) | 5000 | COA:214 | `CoaLedger.*` | VERIFIED |
| 5003 | Loan Loss Provision | 5000 | COA:215 | `CoaLedger.*` | VERIFIED |
| 5004 | Write-off – Bad Loans | 5000 | COA:216 | `CoaLedger.*` | VERIFIED |
| 5005 | Fuel – Motorbikes | 5000 | COA:217 | `CoaLedger.*` | VERIFIED |
| 5101 | Subscriptions | 5100 | COA:222 | `CoaLedger.*` | VERIFIED |
| 5102 | Training & Team Building | 5100 | COA:223 | `CoaLedger.*` | VERIFIED |
| 5103 | Consultancy Fees | 5100 | COA:224 | `CoaLedger.*` | VERIFIED |
| 5104 | Director's Fees | 5100 | COA:225 | `CoaLedger.*` | VERIFIED |
| 5105 | Volunteers/Ambassadors Stipends | 5100 | COA:226 | `CoaLedger.*` | VERIFIED |
| 5106 | NHIF Medical Insurance | 5100 | COA:227 | `CoaLedger.*` | VERIFIED |
| 5107 | Repairs & Maintenance | 5100 | COA:228 | `CoaLedger.*` | VERIFIED |
| 5108 | Board Expenses | 5100 | COA:229 | `CoaLedger.*` | VERIFIED |
| 5109 | Tea/Coffee & Staff Meals | 5100 | COA:230 | `CoaLedger.*` | VERIFIED |
| 5201 | Salaries & Wages – All Staff | 5200 | COA:235 | `CoaLedger.*` | VERIFIED |
| 5202 | Rent | 5200 | COA:236 | `CoaLedger.*` | VERIFIED |
| 5203 | Utilities (Electricity, Water) | 5200 | COA:237 | `CoaLedger.*` | VERIFIED |
| 5204 | Internet & Communications | 5200 | COA:238 | `CoaLedger.*` | VERIFIED |
| 5205 | Stationery & Printing | 5200 | COA:239 | `CoaLedger.*` | VERIFIED |
| 5206 | Cleaning Services | 5200 | COA:240 | `CoaLedger.*` | VERIFIED |
| 5207 | Advertising & Promotion | 5200 | COA:241 | `CoaLedger.*` | VERIFIED |
| 5208 | Office Supplies | 5200 | COA:242 | `CoaLedger.*` | VERIFIED |
| 5209 | Professional Fees | 5200 | COA:243 | `CoaLedger.*` | VERIFIED |
| 5210 | Insurance | 5200 | COA:244 | `CoaLedger.*` | VERIFIED |
| 5211 | License & Regulatory Fees | 5200 | COA:245 | `CoaLedger.*` | VERIFIED |
| 5212 | Software Subscription & Maintenance | 5200 | COA:246 | `CoaLedger.*` | VERIFIED |
| 5213 | Current year depreciation | 5200 | COA:247 | `CoaLedger.*` | VERIFIED |
| 5214 | Travelling Allowance and Accomodation | 5200 | COA:248 | `CoaLedger.*` | VERIFIED |
| 5215 | Marketing and Advertisement | 5200 | COA:249 | `CoaLedger.*` | VERIFIED |
| 5216 | NSSF Contribution | 5200 | COA:250 | `CoaLedger.*` | VERIFIED |
| 5217 | S/Duty Lease | 5200 | COA:251 | `CoaLedger.*` | VERIFIED |
| 5401 | Current year depreciation | 5400 | COA:259 | `CoaLedger.*` | VERIFIED |
| 5501 | Wakandi Fees | 5500 | COA:264 | `CoaLedger.*` | VERIFIED |
| 5502 | BANK CHARGES | 5500 | COA:265 | `CoaLedger.*` | VERIFIED |

### Cash and bank accounts

Evidence: `WKD-UI-0032`, `INV-W-133`, `WKD-B2-A11Y-38`. Display strings such as `[1005] BANK NMB` were reduced to the documented ledger code in `.AccountCode`, per `ACC:78`. All values are `VERIFIED`.

| Source | Target | Exact values | Classification |
|---|---|---|---|
| ACC:47 | `CashBankAccount.AccountNumber`, `.Name`, `.Type`, `.AccountCode` | `953290000064`, `NMB BANK`, `Bank`, `1005` | VERIFIED |
| ACC:48 | `CashBankAccount.AccountNumber`, `.Name`, `.Type`, `.AccountCode` | `953290000011`, `CRDB BANK`, `Bank`, `1003` | VERIFIED |
| ACC:49 | `CashBankAccount.AccountNumber`, `.Name`, `.Type`, `.AccountCode` | `953290000002`, `Wakandi`, `Cash`, `1001` | VERIFIED |
| ACC:50 | `CashBankAccount.AccountNumber`, `.Name`, `.Type`, `.AccountCode` | `953290000001`, `Vault`, `Cash`, `1002` | VERIFIED |

The manifest declaration order is `1005`, `1003`, `1001`, `1002`; that order is preserved in `ConfigurationSeedData.CashBankAccounts`.

### Financial years

Evidence: `WKD-UI-0032`, `INV-W-133`, `WKD-B2-A11Y-38`. All values are `VERIFIED`. `dd-MM-yyyy` source dates were converted to `DateOnly`.

| Source | Target | Exact values | Classification |
|---|---|---|---|
| ACC:27 | `FinancialYear.Label`, `.FyStart`, `.FyEnd`, `.IsActive` | `MFSLMFI`, 2026-01-01, 2026-12-31, `true` | VERIFIED |
| ACC:28 | `FinancialYear.Label`, `.FyStart`, `.FyEnd`, `.IsActive` | `MFSLMFI`, 2025-01-01, 2025-12-31, `false` | VERIFIED |

Both rows share the label `MFSLMFI`; the stable key includes the dates. No `TenantId` value was seeded.

### Savings product

Target: `SavingsProduct.*`. Evidence: staging evidence `C1`–`C18`; `C19` is excluded. The owner approved this exact row on 2026-11-26 after the previously missing `AccountName` value was observed. It is seeded through the same idempotent path as the manifest rows.

| Field | Exact seeded value | Source | Classification |
|---|---|---|---|
| `Name` | `DOWN PAYMENT` | STAGING:C1 | VERIFIED; owner-approved |
| `Type` | `Deposits` | STAGING:C2 | VERIFIED; owner-approved |
| `AccountName` | `DOWN PAYMENT` | STAGING:C4 | VERIFIED; owner-approved |
| `GeneralLedgerCode` | `2010` | STAGING:C5 | VERIFIED; owner-approved; display was `[2010] Down Payment` |
| `MinimumBalance` | `0m` | STAGING:C8 | VERIFIED; owner-approved |
| `MinimumTransactionAmount` | `1m` | STAGING:C9 | VERIFIED; owner-approved |
| `MaximumTransactionAmount` | `100000000m` | STAGING:C10 | VERIFIED; owner-approved |
| `AllowedAsGuarantor` | `true` | STAGING:C12 | VERIFIED; owner-approved |
| `AllowedAsCollateral` | `true` | STAGING:C13 | VERIFIED; owner-approved |
| `PrimaryAccount` | `false` | STAGING:C14 | VERIFIED; owner-approved |
| `AllowedMultipleAccounts` | `false` | STAGING:C15 | VERIFIED; owner-approved |
| `AllowInterestPayout` | `false` | STAGING:C16 | VERIFIED; owner-approved |
| `AddChargesOnTransfer` | `false` | STAGING:C17 | VERIFIED; owner-approved |
| `Description`, `Permission`, `AccountNumber`, `InterestPayoutAccountName`, `InterestPayoutGeneralLedgerCode` | null | STAGING:C3, C6, C7, C11, C19 | VERIFIED blank or placeholder; null or omit |
| `Charges` | empty collection | STAGING:C18 | VERIFIED no observed rows; none invented |

The staging account number `953290000016` in `C19` is a generated product reference observed for evidence only. It is not a seed value and is not hardcoded in code or tests.

### Roles

Evidence: `WKD-UI-0038`, `INV-W-139`, `WKD-B2-A11Y-44`. Target: `IdentityRole<Guid>.Name`. All values are `VERIFIED`.

| Source | Role name | Classification |
|---|---|---|
| ROLE:23 | Accountant | VERIFIED |
| ROLE:23 | Admin | VERIFIED |
| ROLE:23 | Auditor | VERIFIED |
| ROLE:23 | Board Member | VERIFIED |
| ROLE:23 | Board Member Representative | VERIFIED |
| ROLE:23 | Branch Manager | VERIFIED |
| ROLE:23 | CEO | VERIFIED |
| ROLE:23 | Client | VERIFIED |
| ROLE:23 | Client Manager | VERIFIED |
| ROLE:23 | Credit Committee | VERIFIED |
| ROLE:23 | Credit Officer | VERIFIED |
| ROLE:23 | Director | VERIFIED |
| ROLE:23 | General Manager | VERIFIED |
| ROLE:23 | Loan Officer | VERIFIED |
| ROLE:23 | Managing Director | VERIFIED |
| ROLE:23 | Support | VERIFIED |
| ROLE:23 | Teller | VERIFIED |

`DEMO_ROLE_READONLY` is a synthetic unsaved test value and `Admin User` is a user reference; both are excluded. No permission grants are created. Role names are seeded only after the user store is non-empty.

## Deferred items and reasons

| Deferred item | Reason | Decision source |
|---|---|---|
| Generated savings account number `953290000016` | Generated staging reference, owner-excluded from seed and not hardcoded | Staging evidence C19 |
| Five credit-product policies | Five staging rows were observed after full load, but `CreditProductPolicy.Code` is required and remains unresolved; no `Code` field appeared in the edited policy form | Manifest §7.1; staging evidence D2, D5 |
| Membership policies and holidays | Two membership-policy rows and all seven checked working days were observed after full load, but no approved Enterprise mapping or required field set is documented | Manifest §7.2–7.3; staging evidence D3–D4 |
| Accounting settings row | `MFSL MFI` appears as `Credit Union Name` on `/settings/account`, but `AccountingSettings.Name` is unresolved; `InterBranchLedgerId` still shows `Select option` and has no documented Guid mapping; general settings values have no approved target | Manifest §8; staging evidence A1–A8 |
| Three branches | All three rows display Branch Code `N/A` and all three Edit Branch forms have a blank `Branch Code` textbox; schedule conflict exists, and `08:00`–`17:00` is reserved for a later package | Manifest §6; staging evidence B1–B7 |
| Four fee-master rows and two loan-product charge definitions | `/settings/products/fee-penalties` shows `No data available`; no standalone charge-master target exists; fee account/tax fields have no target; percentage-to-decimal unit is unknown | Manifest §1, C2, C16; staging evidence D1, E1–E10 |
| Four loan stages and six product GL mappings | No target entity or fields in `LoanProduct` | Manifest §3, §5.3, C4; staging evidence F1–F5, G01–G31 |
| Role permission strings | Source uses `Entity : Action`; Enterprise uses lowercase dotted keys; no mapping documented | Manifest §11, C8 |
| Accounting categories | Only 68 of 100 page-one names were recoverable and 247 of 347 names are unextracted | Manifest §8, C15 |
| Five top-level COA groups without numeric codes | Explicitly excluded; their exact headings are used only as `CoaGroup.GroupType` values | Manifest §5.1, task scope |
| Tax rates and auto-debit rules | General settings display `2`, `30` and `100000000`, but no approved Enterprise target, tax implementation or auto-debit entity exists | Manifest §10, §12; staging evidence A4–A6 |
| Opening balances, balances, dates and transaction history | COA monetary values are redacted and explicitly excluded | Manifest §5.2, C14 |
| All personal, member, client, staff, user, tenant and balance records | Explicit owner exclusion | Manifest §3, §13 |
| Schema changes, migrations, raw SQL seeds, direct DB writes, live browser/Wakandi access, deployment, money movement, posting, charge calculation and tax implementation | Explicit non-goals of this work package | Work package scope |

## Schema defaults and assigned infrastructure values

The following fields are not assigned from source values because the source is `N.A.`, UNKNOWN or absent. Existing CLR/EF defaults remain in place unless a row explicitly notes an assigned infrastructure value. No zero, false or empty string was substituted for a nullable value.

| Entity | Field | Default retained | Basis |
|---|---|---|---|
| `LoanProduct` | `GracePeriod` | `0` | PROD:80 `N.A.`; non-nullable schema default |
| `LoanProduct` | `LoanProvisioning` | `null` | PROD:89 `N.A.`; nullable |
| `LoanProduct` | `EnableMultipleLoans` | `false` | PROD:91 `N.A.`; non-nullable schema default |
| `LoanProduct` | `CapOnPrincipalBorrowed` | `null` | No documented value |
| `LoanProduct` | `AdvancePaymentStrategy` | `null` | No documented value |
| `LoanProduct` | `PreClosureInterestCalculation` | `null` | No documented value |
| `LoanProduct` | `RecalculateInterestOnRepayment` | `false` | No documented value |
| `LoanProduct` | `RecalculateInterestOnAccrual` | `false` | No documented value |
| `LoanProduct` | `InterestCompoundingOn` | `null` | No documented value |
| `LoanProduct` | `AccrueInterestAfterMaturity` | `false` | No documented value |
| `LoanProduct` | `Charges` | empty list | Charge rows are deferred |
| `LoanProduct` (STAFF LOAN only) | `Guarantors` | `Others` | PROD:108 `N.A.`; non-nullable schema default |
| `LoanProduct` (STAFF LOAN only) | `MinimumGuarantors` | `2` | PROD:109 `N.A.`; non-nullable schema default |
| `LoanProduct` (STAFF LOAN only) | `CollateralType` | `Others` | PROD:110 `N.A.`; non-nullable schema default |
| `LoanProduct` (STAFF LOAN only) | `CollateralRatio` | `150` | PROD:111 `N.A.`; non-nullable schema default |
| `CoaGroup` | `ParentGroupId` | `null` | Top-level groups without codes are deferred |
| `CoaGroup` | `SortOrder` | `1`–`38` | No documented source field; the seeder assigns deterministic document order |
| `CoaLedger` | `Description` | `null` | No documented value |
| `CoaLedger` | `OpeningBalanceMinorUnits` | `null` | COA:357 redaction |
| `CoaLedger` | `OpeningBalanceDc` | `Debit` | Manifest §5.2; no documented direction value |
| `CoaLedger` | `OpeningDate` | `null` | COA:357 redaction |
| `CoaLedger` | `BankCashAccountId` | `null` | No documented mapping |
| `CoaLedger` | `Reconciliation` | `false` | No documented value |
| `CoaLedger` | `CategoryId` | `null` | Accounting categories deferred |
| `CoaLedger` | `MaturityDate` | `null` | No documented value |
| `CoaLedger` | `Notes` | `null` | No documented value |
| `CashBankAccount` | `IsDefault` | `false` | Manifest §5.3 marks it UNKNOWN |
| `FinancialYear` | `Prefix` | `null` | Unknown |
| `FinancialYear` | `TenantId` | `null` | Tenant data excluded |
| `FinancialYear` | `AccountLocked` | `false` | Unknown |
| `FinancialYear` | `IsClosed` | `false` | Unknown |
| `IdentityRole<Guid>` | `RoleAccessGrant` rows | none | Permission format has no documented mapping |

`Id`, `InstitutionId`, `CreatedAt` and `UpdatedAt` are infrastructure values set by the seeder to create valid rows; they are not copied from the source corpus. `InstitutionId` is supplied by the operator to the explicit seed command; no institution row is created.

## No-personal-data confirmation

No member, client, customer, staff, user, tenant, personal name, contact, member balance, account balance or transaction value was extracted or seeded. Product account numbers and GL codes in this manifest are product/ledger references only. The synthetic test identity used by backend tests is not part of the seed data. Role names contain no user references; `Admin User` and `DEMO_ROLE_READONLY` are excluded.

## Known remaining items

- Manifest conflict C1 is reconciled by accepted decision `D-030` in `BLOCKERS_AND_DECISIONS.md` and the detailed note at `C1_CONFIGURATION_SEED_DECISION_NOTE.md`. The exception is limited to the owner-approved setup/configuration rows in this task; `D-014` remains in force for all personal and business data.
- Merge, promotion and deployment remain separately gated and are not authorized by this provenance document.
- Read-only staging follow-up for the deferred fields is recorded in `docs/replication/SEED_CONFIGURATION_STAGING_EVIDENCE.md`, including SHA-256 hashes for every new evidence snapshot. `C1`–`C18` was approved by the owner and implemented; the follow-up did not add any other seed row. Required owner or architect decisions remain open for the unresolved fields listed there.
- Final gate results and independent QA/evidence audit outcomes are recorded in the final verification section below. This implementation is not self-approved.

## Final verification

All commands were run from the repository root on 2026-11-26. Gate logs are stored outside the working tree at `C:\Users\atili\AppData\Local\Temp\opencode\aimscams-final-gates-2026-11-26\`. No repository file, CI configuration, package manifest or assertion was changed to make a gate pass.

| Gate | Exact command | Result |
|---|---|---|
| Diff whitespace | `git diff --check` | Exit `0`; only line-ending warnings for pre-existing working files were emitted |
| npm lockfile restore | `npm ci --ignore-scripts` | Exit `0`; `78` packages added and audited, `0` vulnerabilities |
| .NET locked restore | `& 'C:\Users\atili\.dotnet\dotnet.exe' restore backend.tests/Aimscams.Enterprise.Api.Tests.csproj --locked-mode` | Exit `0`; all projects up to date |
| .NET format, API | `& 'C:\Users\atili\.dotnet\dotnet.exe' format whitespace backend/Aimscams.Enterprise.Api.csproj --verify-no-changes --no-restore` | Exit `0` |
| .NET format, tests | `& 'C:\Users\atili\.dotnet\dotnet.exe' format whitespace backend.tests/Aimscams.Enterprise.Api.Tests.csproj --verify-no-changes --no-restore` | Exit `0` |
| Backend full suite | `& 'C:\Users\atili\.dotnet\dotnet.exe' test backend.tests/Aimscams.Enterprise.Api.Tests.csproj --configuration Release --no-restore` | Exit `0`; `132` passed, `0` failed, `0` skipped |
| Frontend lint | `npm run lint` | Exit `0`; `235` files checked, no fixes applied |
| Frontend build | `npm run build` | Exit `0`; TypeScript check and Vite production build passed |
| Frontend full suite | `npm test -- --reporter=line` | `172` passed, `0` failed in `12.2m`; only the reporter format was changed from the default, with no test, timeout or assertion change |
| npm audit | `npm audit --audit-level=high` | Exit `0`; `0` vulnerabilities |
| Secret scan | `npm run scan:secrets` | Exit `0`; `539` tracked text files scanned, `0` findings |
| NuGet advisories | `npm run check:advisories` with `C:\Users\atili\.dotnet` first on `PATH` | Exit `0`; all four checked projects reported `advisory_check=PASS` and no vulnerable packages |

The first NuGet advisory attempt used the default system `dotnet` shim and failed because no SDK was installed at that location. The rerun used the verified user-level SDK at `C:\Users\atili\.dotnet\dotnet.exe` and passed. No `global.json`, provider setting or repository file was changed.

The full Playwright run emitted Vite proxy `ECONNREFUSED` messages for `/api/antiforgery/token` while the backend was not running. The suite nevertheless completed with `172` passed and `0` failed. This is recorded as an observed condition, not a gate failure and not an authorization to change tests.

One weak assertion was corrected before the final gates: the cash-account test had compared the expected code list to itself. It now compares `AccountCode` values from the seeded `CashBankAccounts` table to the exact ordered expected codes. No assertion was removed, skipped or relaxed.

After the independent QA review, the stale backend test count in `C1_CONFIGURATION_SEED_DECISION_NOTE.md` was corrected from `131` to `132`, and the superseded C1-open and frontend-suite status lines were corrected to the final outcomes. Both .NET format checks and `git diff --check` were then rerun on the final worktree with exit `0`. Logs are `dotnet-format-api-post-qa.txt`, `dotnet-format-tests-post-qa.txt` and `git-diff-check-post-qa.txt` in the gate log directory. The two format logs were regenerated with explicit command and exit-code content after the fresh evidence audit observed that silent successful `dotnet format` runs had produced no `Tee-Object` files. No source, test, configuration or assertion was changed by these QA- and audit-driven documentation corrections.

Independent QA verdict: `ACCEPT WITH NON-BLOCKING FINDINGS`, with no blocking findings. Fresh independent evidence audit verdict: `ACCEPT WITH NON-BLOCKING FINDINGS`, with no blocking findings. The final audit findings were documentation-only: the missing format logs were regenerated, and the role-seeding wording in `C1_CONFIGURATION_SEED_DECISION_NOTE.md` was corrected to state that up to 17 role names are created only when the user store is non-empty. External staging state, live CLI seed execution and production rollout remain explicitly not run. Neither independent reviewer modified any file, and neither verdict authorizes commit, push, merge or deployment.

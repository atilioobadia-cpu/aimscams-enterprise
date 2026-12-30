namespace Aimscams.Enterprise.Api.Seeding;

/// <summary>
/// Configuration-only values transcribed from the governed evidence manifest.
/// Every row carries its source line so the seed can be audited without live
/// Wakandi access. Personal, tenant, member, staff and transaction data are
/// deliberately absent.
/// </summary>
public static class ConfigurationSeedData
{
    public const string ManifestPath = @"C:\Users\atili\AppData\Local\Temp\aimscams-seed-manifest-2026-11-26.md";
    public const string ManifestSha256 = "39D1FA57F23016100FDEB36B3328770349F991D15AB24744B3BDAFA5F4920C62";

    public const string Assets = "Assets";
    public const string LiabilitiesAndOwnersEquity = "Liabilities and Owners Equity";
    public const string CapitalAccount = "Capital Account";
    public const string Incomes = "Incomes";
    public const string Expenses = "Expenses";

    public static readonly IReadOnlyList<SeedLoanProduct> LoanProducts =
    [
        new(
            "ASSET FINANCING", "PROD:24,72-111", "Business Individual Loans",
            100_000m, 20_000_000m, 4, 96, "Months",
            "Others", 2, "Others", 150,
            "4001", "4101", 5m),
        new(
            "EMERGENCY LOAN", "PROD:25,72-111", "Emergency Loans",
            50_000m, 10_000_000m, 1, 24, "Months",
            "Members", 2, "Others", 150,
            "4002", "4101", 5m),
        new(
            "STAFF LOAN", "PROD:26,72-111", "Staff Loans",
            100_000m, 20_000_000m, 1, 24, "Months",
            null, null, null, null,
            "4005", "4101", 5m),
        new(
            "BUSINESS LOAN", "PROD:27,72-111", "Business Individual Loans",
            500_000m, 10_000_000m, 4, 96, "Weeks",
            "Others", 2, "Others", 150,
            "4004", "4101", 5m),
        new(
            "HOUSING LOAN", "PROD:28,72-111", "Housing Microfinance Loans",
            500_000m, 20_000_000m, 1, 180, "Months",
            "Members", 2, "Others", 150,
            "4003", "4101", 5m)
    ];

    public static readonly IReadOnlyList<SeedCoaGroup> CoaGroups =
    [
        new("1000", "CASH AND CASH EQUIVALENTS", Assets, "COA:45"),
        new("1010", "TELLERS", Assets, "COA:53"),
        new("1100", "SHORT TERM INVESTMENTS", Assets, "COA:59"),
        new("1200", "TOTAL LOANS", Assets, "COA:62"),
        new("1300", "CUMULATIVE LOAN LOSSES", Assets, "COA:72"),
        new("1400", "INTEREST AND EXPECTED FEES", Assets, "COA:75"),
        new("1500", "CURRENT ASSETS", Assets, "COA:78"),
        new("1600", "LONG-TERM INVESTMENTS", Assets, "COA:87"),
        new("1700", "NON-CURRENT ASSETS", Assets, "COA:90"),

        new("2000", "CURRENT LIABILITIES", LiabilitiesAndOwnersEquity, "COA:103"),
        new("2100", "INTEREST DEBTS", LiabilitiesAndOwnersEquity, "COA:118"),
        new("2200", "MEMBERS SAVINGS AND DEPOSITS", LiabilitiesAndOwnersEquity, "COA:121"),
        new("2300", "SHORT-TERM LOANS", LiabilitiesAndOwnersEquity, "COA:124"),
        new("2400", "LONG-TERM LOANS", LiabilitiesAndOwnersEquity, "COA:127"),
        new("2500", "UNPAID EXPENSES", LiabilitiesAndOwnersEquity, "COA:132"),
        new("2600", "SUSPENDED INCOME", LiabilitiesAndOwnersEquity, "COA:137"),
        new("2700", "POSTPONED SUBSIDIES", LiabilitiesAndOwnersEquity, "COA:140"),

        new("3000", "MEMBERS SHARES", CapitalAccount, "COA:145"),
        new("3100", "PROFIT/LOSS", CapitalAccount, "COA:148"),
        new("3200", "ACCUMULATION OF PROFIT/LOSS FOR THE RELEVANT YEAR", CapitalAccount, "COA:153"),
        new("3300", "ACCUMULATION OF PROFIT/LOSS FOR THE PAST YEARS", CapitalAccount, "COA:156"),
        new("3400", "CHANGE OF OWNER'S EQUITY", CapitalAccount, "COA:159"),

        new("4000", "INTEREST INCOME", Incomes, "COA:174"),
        new("4100", "OTHER INCOME FROM LOANS", Incomes, "COA:183"),
        new("4200", "OTHER INCOME", Incomes, "COA:191"),
        new("4300", "INCOME TO GENERATE INVESTMENTS", Incomes, "COA:199"),
        new("4400", "SUBSIDIES", Incomes, "COA:202"),
        new("4500", "OTHER REVENUES", Incomes, "COA:205"),

        new("5000", "LOAN EXPENSES", Expenses, "COA:210"),
        new("5100", "HR & DEVELOPMENT", Expenses, "COA:219"),
        new("5200", "ADMINISTRATIVE COSTS", Expenses, "COA:232"),
        new("5300", "BUSINESS COSTS", Expenses, "COA:253"),
        new("5400", "EQUIPMENT COSTS", Expenses, "COA:256"),
        new("5500", "OTHER COSTS", Expenses, "COA:261"),
        new("5600", "OFFICE COSTS", Expenses, "COA:267"),
        new("5700", "ESTATE EXPENSES", Expenses, "COA:270"),
        new("5800", "TRAVEL COSTS", Expenses, "COA:273"),
        new("5900", "SYSTEM COSTS", Expenses, "COA:276")
    ];

    public static readonly IReadOnlyList<SeedCoaLedger> CoaLedgers =
    [
        new("1001", "Wakandi", "1000", "COA:48"),
        new("1002", "Cash on Hand", "1000", "COA:49"),
        new("1003", "BANK CRDB", "1000", "COA:50"),
        new("1005", "BANK NMB", "1000", "COA:51"),
        new("1011", "Teller 2", "1010", "COA:56"),
        new("1012", "Teller 1", "1010", "COA:57"),
        new("1201", "ASSET LOAN", "1200", "COA:65"),
        new("1202", "EMERGENCY LOAN", "1200", "COA:66"),
        new("1203", "BUSINESS LOAN", "1200", "COA:67"),
        new("1204", "HOUSING LOAN", "1200", "COA:68"),
        new("1205", "STAFF LOAN", "1200", "COA:69"),
        new("1206", "SUSPENSE ON LOAN", "1200", "COA:70"),
        new("1501", "Prepaid Corporate Tax", "1500", "COA:81"),
        new("1502", "Loan Processing Fees Receivable", "1500", "COA:82"),
        new("1503", "Staff Advances/Receivables", "1500", "COA:83"),
        new("1504", "Prepaid Expenses", "1500", "COA:84"),
        new("1505", "Interest Receivable", "1500", "COA:85"),
        new("1701", "Furniture & Fittings", "1700", "COA:93"),
        new("1702", "Office Equipment", "1700", "COA:94"),
        new("1703", "Motorbikes for Agents", "1700", "COA:95"),
        new("1704", "GPS Trackers", "1700", "COA:96"),
        new("1705", "Fireproof Safe & Cabinets", "1700", "COA:97"),
        new("1706", "Software Licenses", "1700", "COA:98"),
        new("1707", "Leasehold Improvements", "1700", "COA:99"),
        new("2001", "Tax Payable (Current tax liabilities)", "2000", "COA:106"),
        new("2002", "Wakandi Charges", "2000", "COA:107"),
        new("2003", "Insurance premiums", "2000", "COA:108"),
        new("2004", "Overpayments", "2000", "COA:109"),
        new("2005", "Accounts Payable", "2000", "COA:110"),
        new("2006", "Staff Salaries Payable", "2000", "COA:111"),
        new("2007", "Interest Payable to Lenders", "2000", "COA:112"),
        new("2008", "Deferred Loan Income", "2000", "COA:113"),
        new("2009", "Accrued Expenses", "2000", "COA:114"),
        new("2010", "Down Payment", "2000", "COA:115"),
        new("2011", "Tax Payable", "2000", "COA:116"),
        new("2012", "Teller Cash Overage Suspense", "2000", "SYSTEM:TELLER-CLOSE"),
        new("2401", "Long-term Loans from Lenders", "2400", "COA:130"),
        new("2501", "Accumulated depreciation", "2500", "COA:135"),
        new("3101", "PROFIT AND LOSS A/C", "3100", "COA:151"),
        new("3401", "Education Fund", "3400", "COA:162"),
        new("3401", "Bad And Doubtful Debts Provision", "3400", "COA:163"),
        new("3402", "Statutory Reserve Funds", "3400", "COA:164"),
        new("3403", "Share Transfer Fund", "3400", "COA:165"),
        new("3404", "Share Capital", "3400", "COA:166"),
        new("3405", "Retained Earning", "3400", "COA:167"),
        new("3406", "Grants", "3400", "COA:168"),
        new("3407", "Insurance Fund", "3400", "COA:169"),
        new("3408", "Revaluation Reserves", "3400", "COA:170"),
        new("4001", "INTEREST INCOME ON ASSET LOAN", "4000", "COA:177"),
        new("4002", "INTEREST INCOME ON EMERGENCY LOAN", "4000", "COA:178"),
        new("4003", "INTEREST INCOME ON HOUSING LOAN", "4000", "COA:179"),
        new("4004", "INTEREST INCOME ON BUSINESS LOAN", "4000", "COA:180"),
        new("4005", "INTEREST INCOME ON STAFF LOAN", "4000", "COA:181"),
        new("4101", "LOAN MANAGEMENT FEE", "4100", "COA:186"),
        new("4102", "DEVICE TRACKING FEE", "4100", "COA:187"),
        new("4103", "LOAN RESTRUCTURING FEE", "4100", "COA:188"),
        new("4104", "LOAN PENALTY", "4100", "COA:189"),
        new("4201", "Insurance Commision", "4200", "COA:194"),
        new("4202", "Income from Sale of Repossessed Assets", "4200", "COA:195"),
        new("4203", "Subscription Fees", "4200", "COA:196"),
        new("4204", "Other Operational Income", "4200", "COA:197"),
        new("5001", "Tracker Device Purchase & Installation", "5000", "COA:213"),
        new("5002", "Field Transport (Loan Monitoring)", "5000", "COA:214"),
        new("5003", "Loan Loss Provision", "5000", "COA:215"),
        new("5004", "Write-off – Bad Loans", "5000", "COA:216"),
        new("5005", "Fuel – Motorbikes", "5000", "COA:217"),
        new("5101", "Subscriptions", "5100", "COA:222"),
        new("5102", "Training & Team Building", "5100", "COA:223"),
        new("5103", "Consultancy Fees", "5100", "COA:224"),
        new("5104", "Director's Fees", "5100", "COA:225"),
        new("5105", "Volunteers/Ambassadors Stipends", "5100", "COA:226"),
        new("5106", "NHIF Medical Insurance", "5100", "COA:227"),
        new("5107", "Repairs & Maintenance", "5100", "COA:228"),
        new("5108", "Board Expenses", "5100", "COA:229"),
        new("5109", "Tea/Coffee & Staff Meals", "5100", "COA:230"),
        new("5201", "Salaries & Wages – All Staff", "5200", "COA:235"),
        new("5202", "Rent", "5200", "COA:236"),
        new("5203", "Utilities (Electricity, Water)", "5200", "COA:237"),
        new("5204", "Internet & Communications", "5200", "COA:238"),
        new("5205", "Stationery & Printing", "5200", "COA:239"),
        new("5206", "Cleaning Services", "5200", "COA:240"),
        new("5207", "Advertising & Promotion", "5200", "COA:241"),
        new("5208", "Office Supplies", "5200", "COA:242"),
        new("5209", "Professional Fees", "5200", "COA:243"),
        new("5210", "Insurance", "5200", "COA:244"),
        new("5211", "License & Regulatory Fees", "5200", "COA:245"),
        new("5212", "Software Subscription & Maintenance", "5200", "COA:246"),
        new("5213", "Current year depreciation", "5200", "COA:247"),
        new("5214", "Travelling Allowance and Accomodation", "5200", "COA:248"),
        new("5215", "Marketing and Advertisement", "5200", "COA:249"),
        new("5216", "NSSF Contribution", "5200", "COA:250"),
        new("5217", "S/Duty Lease", "5200", "COA:251"),
        new("5401", "Current year depreciation", "5400", "COA:259"),
        new("5501", "Wakandi Fees", "5500", "COA:264"),
        new("5502", "BANK CHARGES", "5500", "COA:265"),
        new("5503", "Teller Cash Shortage Loss", "5500", "SYSTEM:TELLER-CLOSE")
    ];

    public static readonly IReadOnlyList<SeedCashBankAccount> CashBankAccounts =
    [
        new("953290000064", "NMB BANK", "Bank", "1005", "ACC:47"),
        new("953290000011", "CRDB BANK", "Bank", "1003", "ACC:48"),
        new("953290000002", "Wakandi", "Cash", "1001", "ACC:49"),
        new("953290000001", "Vault", "Cash", "1002", "ACC:50")
    ];

    public static readonly IReadOnlyList<SeedFinancialYear> FinancialYears =
    [
        new("MFSLMFI", new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31), true, "ACC:27"),
        new("MFSLMFI", new DateOnly(2025, 1, 1), new DateOnly(2025, 12, 31), false, "ACC:28")
    ];

    public static readonly IReadOnlyList<SeedSavingsProduct> SavingsProducts =
    [
        new(
            "DOWN PAYMENT", "Deposits", "DOWN PAYMENT", "2010",
            0m, 1m, 100_000_000m,
            true, true, false, false, false, false,
            "STAGING:C1-C18")
    ];

    public static readonly IReadOnlyList<string> RoleNames =
    [
        "Accountant",
        "Admin",
        "Auditor",
        "Board Member",
        "Board Member Representative",
        "Branch Manager",
        "CEO",
        "Client",
        "Client Manager",
        "Credit Committee",
        "Credit Officer",
        "Director",
        "General Manager",
        "Loan Officer",
        "Managing Director",
        "Support",
        "Teller"
    ];
}

public sealed record SeedLoanProduct(
    string Name,
    string Source,
    string LoanType,
    decimal MinimumLoanAmount,
    decimal MaximumLoanAmount,
    int TenureMin,
    int TenureMax,
    string TenureUnit,
    string? Guarantors,
    int? MinimumGuarantors,
    string? CollateralType,
    int? CollateralRatio,
    string? InterestIncomeLedgerCode = null,
    string? ManagementFeeLedgerCode = null,
    decimal? ManagementFeeRatePercent = null);

public sealed record SeedCoaGroup(
    string Code,
    string Name,
    string GroupType,
    string Source);

public sealed record SeedCoaLedger(
    string Code,
    string Name,
    string GroupCode,
    string Source);

public sealed record SeedCashBankAccount(
    string AccountNumber,
    string Name,
    string Type,
    string AccountCode,
    string Source);

public sealed record SeedFinancialYear(
    string Label,
    DateOnly FyStart,
    DateOnly FyEnd,
    bool IsActive,
    string Source);

public sealed record SeedSavingsProduct(
    string Name,
    string Type,
    string AccountName,
    string GeneralLedgerCode,
    decimal MinimumBalance,
    decimal MinimumTransactionAmount,
    decimal MaximumTransactionAmount,
    bool AllowedAsGuarantor,
    bool AllowedAsCollateral,
    bool PrimaryAccount,
    bool AllowedMultipleAccounts,
    bool AllowInterestPayout,
    bool AddChargesOnTransfer,
    string Source);

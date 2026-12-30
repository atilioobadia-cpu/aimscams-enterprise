using System.Text.Json;
using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Seeding;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class ConfigurationSeedTests
{
    private static readonly
        (string Name, string Source, string LoanType, decimal Minimum, decimal Maximum,
         int TenureMin, int TenureMax, string TenureUnit, string? Guarantors,
         int? MinimumGuarantors, string? CollateralType, int? CollateralRatio)[]
        ExpectedLoanProducts =
        [
            ("ASSET FINANCING", "PROD:24,72-111", "Business Individual Loans", 100_000m, 20_000_000m, 4, 96, "Months", "Others", 2, "Others", 150),
            ("EMERGENCY LOAN", "PROD:25,72-111", "Emergency Loans", 50_000m, 10_000_000m, 1, 24, "Months", "Members", 2, "Others", 150),
            ("STAFF LOAN", "PROD:26,72-111", "Staff Loans", 100_000m, 20_000_000m, 1, 24, "Months", null, null, null, null),
            ("BUSINESS LOAN", "PROD:27,72-111", "Business Individual Loans", 500_000m, 10_000_000m, 4, 96, "Weeks", "Others", 2, "Others", 150),
            ("HOUSING LOAN", "PROD:28,72-111", "Housing Microfinance Loans", 500_000m, 20_000_000m, 1, 180, "Months", "Members", 2, "Others", 150)
        ];

    private static readonly (string Code, string Name, string GroupType, string Source)[] ExpectedCoaGroups =
    [
        ("1000", "CASH AND CASH EQUIVALENTS", "Assets", "COA:45"),
        ("1010", "TELLERS", "Assets", "COA:53"),
        ("1100", "SHORT TERM INVESTMENTS", "Assets", "COA:59"),
        ("1200", "TOTAL LOANS", "Assets", "COA:62"),
        ("1300", "CUMULATIVE LOAN LOSSES", "Assets", "COA:72"),
        ("1400", "INTEREST AND EXPECTED FEES", "Assets", "COA:75"),
        ("1500", "CURRENT ASSETS", "Assets", "COA:78"),
        ("1600", "LONG-TERM INVESTMENTS", "Assets", "COA:87"),
        ("1700", "NON-CURRENT ASSETS", "Assets", "COA:90"),
        ("2000", "CURRENT LIABILITIES", "Liabilities and Owners Equity", "COA:103"),
        ("2100", "INTEREST DEBTS", "Liabilities and Owners Equity", "COA:118"),
        ("2200", "MEMBERS SAVINGS AND DEPOSITS", "Liabilities and Owners Equity", "COA:121"),
        ("2300", "SHORT-TERM LOANS", "Liabilities and Owners Equity", "COA:124"),
        ("2400", "LONG-TERM LOANS", "Liabilities and Owners Equity", "COA:127"),
        ("2500", "UNPAID EXPENSES", "Liabilities and Owners Equity", "COA:132"),
        ("2600", "SUSPENDED INCOME", "Liabilities and Owners Equity", "COA:137"),
        ("2700", "POSTPONED SUBSIDIES", "Liabilities and Owners Equity", "COA:140"),
        ("3000", "MEMBERS SHARES", "Capital Account", "COA:145"),
        ("3100", "PROFIT/LOSS", "Capital Account", "COA:148"),
        ("3200", "ACCUMULATION OF PROFIT/LOSS FOR THE RELEVANT YEAR", "Capital Account", "COA:153"),
        ("3300", "ACCUMULATION OF PROFIT/LOSS FOR THE PAST YEARS", "Capital Account", "COA:156"),
        ("3400", "CHANGE OF OWNER'S EQUITY", "Capital Account", "COA:159"),
        ("4000", "INTEREST INCOME", "Incomes", "COA:174"),
        ("4100", "OTHER INCOME FROM LOANS", "Incomes", "COA:183"),
        ("4200", "OTHER INCOME", "Incomes", "COA:191"),
        ("4300", "INCOME TO GENERATE INVESTMENTS", "Incomes", "COA:199"),
        ("4400", "SUBSIDIES", "Incomes", "COA:202"),
        ("4500", "OTHER REVENUES", "Incomes", "COA:205"),
        ("5000", "LOAN EXPENSES", "Expenses", "COA:210"),
        ("5100", "HR & DEVELOPMENT", "Expenses", "COA:219"),
        ("5200", "ADMINISTRATIVE COSTS", "Expenses", "COA:232"),
        ("5300", "BUSINESS COSTS", "Expenses", "COA:253"),
        ("5400", "EQUIPMENT COSTS", "Expenses", "COA:256"),
        ("5500", "OTHER COSTS", "Expenses", "COA:261"),
        ("5600", "OFFICE COSTS", "Expenses", "COA:267"),
        ("5700", "ESTATE EXPENSES", "Expenses", "COA:270"),
        ("5800", "TRAVEL COSTS", "Expenses", "COA:273"),
        ("5900", "SYSTEM COSTS", "Expenses", "COA:276")
    ];

    private static readonly (string Code, string Name, string GroupCode, string Source)[] ExpectedCoaLedgers =
    [
        ("1001", "Wakandi", "1000", "COA:48"),
        ("1002", "Cash on Hand", "1000", "COA:49"),
        ("1003", "BANK CRDB", "1000", "COA:50"),
        ("1005", "BANK NMB", "1000", "COA:51"),
        ("1011", "Teller 2", "1010", "COA:56"),
        ("1012", "Teller 1", "1010", "COA:57"),
        ("1201", "ASSET LOAN", "1200", "COA:65"),
        ("1202", "EMERGENCY LOAN", "1200", "COA:66"),
        ("1203", "BUSINESS LOAN", "1200", "COA:67"),
        ("1204", "HOUSING LOAN", "1200", "COA:68"),
        ("1205", "STAFF LOAN", "1200", "COA:69"),
        ("1206", "SUSPENSE ON LOAN", "1200", "COA:70"),
        ("1501", "Prepaid Corporate Tax", "1500", "COA:81"),
        ("1502", "Loan Processing Fees Receivable", "1500", "COA:82"),
        ("1503", "Staff Advances/Receivables", "1500", "COA:83"),
        ("1504", "Prepaid Expenses", "1500", "COA:84"),
        ("1505", "Interest Receivable", "1500", "COA:85"),
        ("1701", "Furniture & Fittings", "1700", "COA:93"),
        ("1702", "Office Equipment", "1700", "COA:94"),
        ("1703", "Motorbikes for Agents", "1700", "COA:95"),
        ("1704", "GPS Trackers", "1700", "COA:96"),
        ("1705", "Fireproof Safe & Cabinets", "1700", "COA:97"),
        ("1706", "Software Licenses", "1700", "COA:98"),
        ("1707", "Leasehold Improvements", "1700", "COA:99"),
        ("2001", "Tax Payable (Current tax liabilities)", "2000", "COA:106"),
        ("2002", "Wakandi Charges", "2000", "COA:107"),
        ("2003", "Insurance premiums", "2000", "COA:108"),
        ("2004", "Overpayments", "2000", "COA:109"),
        ("2005", "Accounts Payable", "2000", "COA:110"),
        ("2006", "Staff Salaries Payable", "2000", "COA:111"),
        ("2007", "Interest Payable to Lenders", "2000", "COA:112"),
        ("2008", "Deferred Loan Income", "2000", "COA:113"),
        ("2009", "Accrued Expenses", "2000", "COA:114"),
        ("2010", "Down Payment", "2000", "COA:115"),
        ("2011", "Tax Payable", "2000", "COA:116"),
        ("2012", "Teller Cash Overage Suspense", "2000", "SYSTEM:TELLER-CLOSE"),
        ("2401", "Long-term Loans from Lenders", "2400", "COA:130"),
        ("2501", "Accumulated depreciation", "2500", "COA:135"),
        ("3101", "PROFIT AND LOSS A/C", "3100", "COA:151"),
        ("3401", "Education Fund", "3400", "COA:162"),
        ("3401", "Bad And Doubtful Debts Provision", "3400", "COA:163"),
        ("3402", "Statutory Reserve Funds", "3400", "COA:164"),
        ("3403", "Share Transfer Fund", "3400", "COA:165"),
        ("3404", "Share Capital", "3400", "COA:166"),
        ("3405", "Retained Earning", "3400", "COA:167"),
        ("3406", "Grants", "3400", "COA:168"),
        ("3407", "Insurance Fund", "3400", "COA:169"),
        ("3408", "Revaluation Reserves", "3400", "COA:170"),
        ("4001", "INTEREST INCOME ON ASSET LOAN", "4000", "COA:177"),
        ("4002", "INTEREST INCOME ON EMERGENCY LOAN", "4000", "COA:178"),
        ("4003", "INTEREST INCOME ON HOUSING LOAN", "4000", "COA:179"),
        ("4004", "INTEREST INCOME ON BUSINESS LOAN", "4000", "COA:180"),
        ("4005", "INTEREST INCOME ON STAFF LOAN", "4000", "COA:181"),
        ("4101", "LOAN MANAGEMENT FEE", "4100", "COA:186"),
        ("4102", "DEVICE TRACKING FEE", "4100", "COA:187"),
        ("4103", "LOAN RESTRUCTURING FEE", "4100", "COA:188"),
        ("4104", "LOAN PENALTY", "4100", "COA:189"),
        ("4201", "Insurance Commision", "4200", "COA:194"),
        ("4202", "Income from Sale of Repossessed Assets", "4200", "COA:195"),
        ("4203", "Subscription Fees", "4200", "COA:196"),
        ("4204", "Other Operational Income", "4200", "COA:197"),
        ("5001", "Tracker Device Purchase & Installation", "5000", "COA:213"),
        ("5002", "Field Transport (Loan Monitoring)", "5000", "COA:214"),
        ("5003", "Loan Loss Provision", "5000", "COA:215"),
        ("5004", "Write-off – Bad Loans", "5000", "COA:216"),
        ("5005", "Fuel – Motorbikes", "5000", "COA:217"),
        ("5101", "Subscriptions", "5100", "COA:222"),
        ("5102", "Training & Team Building", "5100", "COA:223"),
        ("5103", "Consultancy Fees", "5100", "COA:224"),
        ("5104", "Director's Fees", "5100", "COA:225"),
        ("5105", "Volunteers/Ambassadors Stipends", "5100", "COA:226"),
        ("5106", "NHIF Medical Insurance", "5100", "COA:227"),
        ("5107", "Repairs & Maintenance", "5100", "COA:228"),
        ("5108", "Board Expenses", "5100", "COA:229"),
        ("5109", "Tea/Coffee & Staff Meals", "5100", "COA:230"),
        ("5201", "Salaries & Wages – All Staff", "5200", "COA:235"),
        ("5202", "Rent", "5200", "COA:236"),
        ("5203", "Utilities (Electricity, Water)", "5200", "COA:237"),
        ("5204", "Internet & Communications", "5200", "COA:238"),
        ("5205", "Stationery & Printing", "5200", "COA:239"),
        ("5206", "Cleaning Services", "5200", "COA:240"),
        ("5207", "Advertising & Promotion", "5200", "COA:241"),
        ("5208", "Office Supplies", "5200", "COA:242"),
        ("5209", "Professional Fees", "5200", "COA:243"),
        ("5210", "Insurance", "5200", "COA:244"),
        ("5211", "License & Regulatory Fees", "5200", "COA:245"),
        ("5212", "Software Subscription & Maintenance", "5200", "COA:246"),
        ("5213", "Current year depreciation", "5200", "COA:247"),
        ("5214", "Travelling Allowance and Accomodation", "5200", "COA:248"),
        ("5215", "Marketing and Advertisement", "5200", "COA:249"),
        ("5216", "NSSF Contribution", "5200", "COA:250"),
        ("5217", "S/Duty Lease", "5200", "COA:251"),
        ("5401", "Current year depreciation", "5400", "COA:259"),
        ("5501", "Wakandi Fees", "5500", "COA:264"),
        ("5502", "BANK CHARGES", "5500", "COA:265"),
        ("5503", "Teller Cash Shortage Loss", "5500", "SYSTEM:TELLER-CLOSE")
    ];

    private static readonly (string Number, string Name, string Type, string Code, string Source)[]
        ExpectedCashBankAccounts =
        [
            ("953290000064", "NMB BANK", "Bank", "1005", "ACC:47"),
            ("953290000011", "CRDB BANK", "Bank", "1003", "ACC:48"),
            ("953290000002", "Wakandi", "Cash", "1001", "ACC:49"),
            ("953290000001", "Vault", "Cash", "1002", "ACC:50")
        ];

    private static readonly (string Label, DateOnly Start, DateOnly End, bool Active, string Source)[]
        ExpectedFinancialYears =
        [
            ("MFSLMFI", new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31), true, "ACC:27"),
            ("MFSLMFI", new DateOnly(2025, 1, 1), new DateOnly(2025, 12, 31), false, "ACC:28")
        ];

    private static readonly
        (string Name, string Type, string AccountName, string GeneralLedgerCode,
         decimal MinimumBalance, decimal MinimumTransactionAmount, decimal MaximumTransactionAmount,
         bool AllowedAsGuarantor, bool AllowedAsCollateral, bool PrimaryAccount,
         bool AllowedMultipleAccounts, bool AllowInterestPayout, bool AddChargesOnTransfer,
         string Source)[]
        ExpectedSavingsProducts =
        [
            ("DOWN PAYMENT", "Deposits", "DOWN PAYMENT", "2010",
             0m, 1m, 100_000_000m, true, true, false, false, false, false, "STAGING:C1-C18")
        ];

    private static readonly string[] ExpectedRoleNames =
    [
        "Accountant", "Admin", "Auditor", "Board Member", "Board Member Representative",
        "Branch Manager", "CEO", "Client", "Client Manager", "Credit Committee",
        "Credit Officer", "Director", "General Manager", "Loan Officer", "Managing Director",
        "Support", "Teller"
    ];

    private static EnterpriseDbContext CreateDatabase()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase($"configuration-seed-{Guid.NewGuid():N}")
            .EnableServiceProviderCaching(false)
            .Options;
        return new EnterpriseDbContext(options);
    }

    [Fact]
    public void Seed_data_matches_the_governed_manifest_literals()
    {
        Assert.Equal(
            "39D1FA57F23016100FDEB36B3328770349F991D15AB24744B3BDAFA5F4920C62",
            ConfigurationSeedData.ManifestSha256);

        Assert.Equal(ExpectedLoanProducts.Length, ConfigurationSeedData.LoanProducts.Count);
        foreach (var expected in ExpectedLoanProducts)
        {
            var seed = Assert.Single(ConfigurationSeedData.LoanProducts, item => item.Name == expected.Name);
            Assert.Equal(expected.Source, seed.Source);
            Assert.Equal(expected.LoanType, seed.LoanType);
            Assert.Equal(expected.Minimum, seed.MinimumLoanAmount);
            Assert.Equal(expected.Maximum, seed.MaximumLoanAmount);
            Assert.Equal(expected.TenureMin, seed.TenureMin);
            Assert.Equal(expected.TenureMax, seed.TenureMax);
            Assert.Equal(expected.TenureUnit, seed.TenureUnit);
            Assert.Equal(expected.Guarantors, seed.Guarantors);
            Assert.Equal(expected.MinimumGuarantors, seed.MinimumGuarantors);
            Assert.Equal(expected.CollateralType, seed.CollateralType);
            Assert.Equal(expected.CollateralRatio, seed.CollateralRatio);
        }

        Assert.Equal(ExpectedCoaGroups.Length, ConfigurationSeedData.CoaGroups.Count);
        foreach (var expected in ExpectedCoaGroups)
        {
            var seed = Assert.Single(ConfigurationSeedData.CoaGroups, item => item.Code == expected.Code);
            Assert.Equal(expected.Name, seed.Name);
            Assert.Equal(expected.GroupType, seed.GroupType);
            Assert.Equal(expected.Source, seed.Source);
        }

        Assert.Equal(ExpectedCoaLedgers.Length, ConfigurationSeedData.CoaLedgers.Count);
        foreach (var expected in ExpectedCoaLedgers)
        {
            var seed = Assert.Single(
                ConfigurationSeedData.CoaLedgers,
                item => item.Code == expected.Code && item.Name == expected.Name);
            Assert.Equal(expected.GroupCode, seed.GroupCode);
            Assert.Equal(expected.Source, seed.Source);
        }

        Assert.Equal(ExpectedCashBankAccounts.Length, ConfigurationSeedData.CashBankAccounts.Count);
        foreach (var expected in ExpectedCashBankAccounts)
        {
            var seed = Assert.Single(
                ConfigurationSeedData.CashBankAccounts,
                item => item.AccountNumber == expected.Number);
            Assert.Equal(expected.Name, seed.Name);
            Assert.Equal(expected.Type, seed.Type);
            Assert.Equal(expected.Code, seed.AccountCode);
            Assert.Equal(expected.Source, seed.Source);
        }

        Assert.Equal(ExpectedFinancialYears.Length, ConfigurationSeedData.FinancialYears.Count);
        foreach (var expected in ExpectedFinancialYears)
        {
            var seed = Assert.Single(
                ConfigurationSeedData.FinancialYears,
                item => item.FyStart == expected.Start && item.FyEnd == expected.End);
            Assert.Equal(expected.Label, seed.Label);
            Assert.Equal(expected.Active, seed.IsActive);
            Assert.Equal(expected.Source, seed.Source);
        }

        Assert.Equal(ExpectedSavingsProducts.Length, ConfigurationSeedData.SavingsProducts.Count);
        foreach (var expected in ExpectedSavingsProducts)
        {
            var seed = Assert.Single(ConfigurationSeedData.SavingsProducts, item => item.Name == expected.Name);
            Assert.Equal(expected.Type, seed.Type);
            Assert.Equal(expected.AccountName, seed.AccountName);
            Assert.Equal(expected.GeneralLedgerCode, seed.GeneralLedgerCode);
            Assert.Equal(expected.MinimumBalance, seed.MinimumBalance);
            Assert.Equal(expected.MinimumTransactionAmount, seed.MinimumTransactionAmount);
            Assert.Equal(expected.MaximumTransactionAmount, seed.MaximumTransactionAmount);
            Assert.Equal(expected.AllowedAsGuarantor, seed.AllowedAsGuarantor);
            Assert.Equal(expected.AllowedAsCollateral, seed.AllowedAsCollateral);
            Assert.Equal(expected.PrimaryAccount, seed.PrimaryAccount);
            Assert.Equal(expected.AllowedMultipleAccounts, seed.AllowedMultipleAccounts);
            Assert.Equal(expected.AllowInterestPayout, seed.AllowInterestPayout);
            Assert.Equal(expected.AddChargesOnTransfer, seed.AddChargesOnTransfer);
            Assert.Equal(expected.Source, seed.Source);
        }

        Assert.Equal(ExpectedRoleNames, ConfigurationSeedData.RoleNames);
    }

    [Fact]
    public async Task Seeds_exact_approved_configuration_values()
    {
        await using var db = CreateDatabase();
        var institutionId = Guid.NewGuid();
        var result = await new ConfigurationSeeder(db).SeedAsync(institutionId);

        Assert.Equal(5, result.LoanProductsCreated);
        Assert.Equal(38, result.CoaGroupsCreated);
        Assert.Equal(96, result.CoaLedgersCreated);
        Assert.Equal(4, result.CashBankAccountsCreated);
        Assert.Equal(2, result.FinancialYearsCreated);
        Assert.Equal(1, result.SavingsProductsCreated);
        Assert.Equal(0, result.RolesCreated);
        Assert.True(result.RolesDeferred);

        var products = await db.LoanProducts.AsNoTracking().ToListAsync();
        Assert.Equal(5, products.Count);
        Assert.All(products, product =>
        {
            Assert.Equal(institutionId, product.InstitutionId);
            Assert.Equal("Active", product.Status);
            Assert.Equal(3.5m, product.InterestRate);
            Assert.Equal("Fixed", product.InterestRateType);
            Assert.Equal("Reducing Balance With Equal Installment", product.InterestRateCalculationMethod);
            Assert.Equal("Accrual", product.ConfigureType);
            Assert.Equal("On Due Date", product.AccrualInterestCalculationTerm);
            Assert.Equal("Charges, Interest and Principal", product.RepaymentStrategy);
            Assert.Equal("Adjust Next Installment", product.AdvancePaymentsAdjustment);
            Assert.Equal(0, product.GracePeriod);
            Assert.Null(product.LoanProvisioning);
            Assert.Empty(product.Charges);
        });
        foreach (var expected in ExpectedLoanProducts)
        {
            var product = Assert.Single(products, item => item.Name == expected.Name);
            Assert.Equal(expected.LoanType, product.LoanType);
            Assert.Equal(expected.Minimum, product.MinimumLoanAmount);
            Assert.Equal(expected.Maximum, product.MaximumLoanAmount);
            Assert.Equal(expected.TenureMin, product.TenureMin);
            Assert.Equal(expected.TenureMax, product.TenureMax);
            Assert.Equal(expected.TenureUnit, product.TenureUnit);
            Assert.Equal(expected.Guarantors ?? "Others", product.Guarantors);
            Assert.Equal(expected.MinimumGuarantors ?? 2, product.MinimumGuarantors);
            Assert.Equal(expected.CollateralType ?? "Others", product.CollateralType);
            Assert.Equal(expected.CollateralRatio ?? 150, product.CollateralRatio);
        }

        var groups = await db.CoaGroups.AsNoTracking().ToListAsync();
        Assert.Equal(38, groups.Count);
        Assert.Equal(
            ["Assets", "Capital Account", "Expenses", "Incomes", "Liabilities and Owners Equity"],
            groups.Select(group => group.GroupType).Distinct().OrderBy(value => value));
        foreach (var expected in ExpectedCoaGroups)
        {
            var group = Assert.Single(groups, item => item.Code == expected.Code);
            Assert.Equal(expected.Name, group.Name);
            Assert.Equal(expected.GroupType, group.GroupType);
            Assert.Null(group.ParentGroupId);
            Assert.Equal(Array.IndexOf(ExpectedCoaGroups, expected) + 1, group.SortOrder);
            Assert.True(group.IsActive);
        }

        var ledgers = await db.CoaLedgers.AsNoTracking().ToListAsync();
        Assert.Equal(96, ledgers.Count);
        Assert.Equal(95, ledgers.Select(ledger => ledger.Code).Distinct().Count());
        Assert.Equal(2, ledgers.Count(ledger => ledger.Code == "3401"));
        foreach (var expected in ExpectedCoaLedgers)
        {
            var ledger = Assert.Single(
                ledgers,
                item => item.Code == expected.Code && item.Name == expected.Name);
            var parent = Assert.Single(groups, group => group.Code == expected.GroupCode);
            Assert.Equal(parent.Id, ledger.GroupId);
            Assert.Null(ledger.Description);
            Assert.Null(ledger.OpeningBalanceMinorUnits);
            Assert.Equal("Debit", ledger.OpeningBalanceDc);
            Assert.Null(ledger.OpeningDate);
            Assert.Null(ledger.BankCashAccountId);
            Assert.False(ledger.Reconciliation);
            Assert.Null(ledger.CategoryId);
            Assert.Null(ledger.MaturityDate);
            Assert.Null(ledger.Notes);
            Assert.True(ledger.IsActive);
        }

        var accounts = await db.CashBankAccounts.AsNoTracking().ToListAsync();
        Assert.Equal(4, accounts.Count);
        Assert.Equal(
            ["1001", "1002", "1003", "1005"],
            accounts.Select(account => account.AccountCode).OrderBy(code => code, StringComparer.Ordinal));
        foreach (var expected in ExpectedCashBankAccounts)
        {
            var account = Assert.Single(accounts, item => item.AccountNumber == expected.Number);
            Assert.Equal(expected.Name, account.Name);
            Assert.Equal(expected.Type, account.Type);
            Assert.Equal(expected.Code, account.AccountCode);
            Assert.False(account.IsDefault);
        }

        var years = await db.FinancialYears.AsNoTracking().ToListAsync();
        Assert.Equal(2, years.Count);
        Assert.Equal(2, years.Count(year => year.Label == "MFSLMFI"));
        foreach (var expected in ExpectedFinancialYears)
        {
            var year = Assert.Single(
                years,
                item => item.FyStart == expected.Start && item.FyEnd == expected.End);
            Assert.Equal(expected.Label, year.Label);
            Assert.Equal(expected.Active, year.IsActive);
        }
        Assert.All(years, year =>
        {
            Assert.Null(year.Prefix);
            Assert.Null(year.TenantId);
            Assert.False(year.AccountLocked);
            Assert.False(year.IsClosed);
        });

        var savingsProducts = await db.SavingsProducts.AsNoTracking().ToListAsync();
        Assert.Single(savingsProducts);
        foreach (var expected in ExpectedSavingsProducts)
        {
            var product = Assert.Single(savingsProducts, item => item.Name == expected.Name);
            Assert.Equal(institutionId, product.InstitutionId);
            Assert.Equal(expected.Type, product.Type);
            Assert.Equal(expected.AccountName, product.AccountName);
            Assert.Equal(expected.GeneralLedgerCode, product.GeneralLedgerCode);
            Assert.Equal(expected.MinimumBalance, product.MinimumBalance);
            Assert.Equal(expected.MinimumTransactionAmount, product.MinimumTransactionAmount);
            Assert.Equal(expected.MaximumTransactionAmount, product.MaximumTransactionAmount);
            Assert.Equal(expected.AllowedAsGuarantor, product.AllowedAsGuarantor);
            Assert.Equal(expected.AllowedAsCollateral, product.AllowedAsCollateral);
            Assert.Equal(expected.PrimaryAccount, product.PrimaryAccount);
            Assert.Equal(expected.AllowedMultipleAccounts, product.AllowedMultipleAccounts);
            Assert.Equal(expected.AllowInterestPayout, product.AllowInterestPayout);
            Assert.Equal(expected.AddChargesOnTransfer, product.AddChargesOnTransfer);
            Assert.Null(product.Description);
            Assert.Null(product.Permission);
            Assert.Null(product.AccountNumber);
            Assert.Null(product.InterestPayoutAccountName);
            Assert.Null(product.InterestPayoutGeneralLedgerCode);
            Assert.Empty(product.Charges);
        }
    }

    [Fact]
    public async Task Uses_deterministic_seed_order_and_stable_keys()
    {
        await using var db = CreateDatabase();
        var institutionId = Guid.NewGuid();
        await new ConfigurationSeeder(db).SeedAsync(institutionId);

        Assert.Equal("1000", ExpectedCoaGroups[0].Code);
        Assert.Equal("5900", ExpectedCoaGroups[^1].Code);
        Assert.Equal("1001", ExpectedCoaLedgers[0].Code);
        Assert.Equal("5503", ExpectedCoaLedgers[^1].Code);
        Assert.Equal("Accountant", ExpectedRoleNames[0]);
        Assert.Equal("Teller", ExpectedRoleNames[^1]);

        var groupCodes = await db.CoaGroups.AsNoTracking()
            .OrderBy(group => group.Code)
            .Select(group => group.Code)
            .ToListAsync();
        Assert.Equal(
            ExpectedCoaGroups.Select(group => group.Code).OrderBy(code => code),
            groupCodes);

        var ledgerKeys = await db.CoaLedgers.AsNoTracking()
            .OrderBy(ledger => ledger.Code)
            .ThenBy(ledger => ledger.Name)
            .Select(ledger => $"{ledger.Code}:{ledger.Name}")
            .ToListAsync();
        Assert.Equal(
            ExpectedCoaLedgers
                .Select(ledger => $"{ledger.Code}:{ledger.Name}")
                .OrderBy(key => key, StringComparer.Ordinal),
            ledgerKeys);

        var accountCodes = await db.CashBankAccounts.AsNoTracking()
            .OrderBy(account => account.AccountCode)
            .Select(account => account.AccountCode)
            .ToListAsync();
        Assert.Equal(["1001", "1002", "1003", "1005"], accountCodes);
        Assert.Equal("DOWN PAYMENT", ExpectedSavingsProducts[0].Name);

        var savingsNames = await db.SavingsProducts.AsNoTracking()
            .OrderBy(product => product.Name)
            .Select(product => product.Name)
            .ToListAsync();
        Assert.Equal(
            ExpectedSavingsProducts.Select(product => product.Name).OrderBy(name => name, StringComparer.Ordinal),
            savingsNames);
    }

    [Fact]
    public async Task Repeating_the_seed_creates_no_duplicates_or_domain_state_change()
    {
        await using var db = CreateDatabase();
        var institutionId = Guid.NewGuid();
        var seeder = new ConfigurationSeeder(db);

        var first = await seeder.SeedAsync(institutionId);
        Assert.Equal(146, first.CreatedRows);
        Assert.Equal(1, first.SavingsProductsCreated);
        var before = await SnapshotAsync(db);

        var second = await seeder.SeedAsync(institutionId);

        Assert.Equal(0, second.CreatedRows);
        Assert.Equal(1, second.SavingsProductsExisting);
        Assert.Equal(first.CreatedRows, second.ExistingRows);
        Assert.True(second.RolesDeferred);
        Assert.Equal(before, await SnapshotAsync(db));
        Assert.Equal(5, await db.LoanProducts.CountAsync());
        Assert.Equal(38, await db.CoaGroups.CountAsync());
        Assert.Equal(96, await db.CoaLedgers.CountAsync());
        Assert.Equal(4, await db.CashBankAccounts.CountAsync());
        Assert.Equal(2, await db.FinancialYears.CountAsync());
        Assert.Equal(1, await db.SavingsProducts.CountAsync());
        Assert.Equal(2, await db.CoaLedgers.CountAsync(ledger => ledger.Code == "3401"));
    }

    [Fact]
    public async Task Does_not_update_existing_savings_product_and_isolates_institutions()
    {
        await using var db = CreateDatabase();
        var institutionId = Guid.NewGuid();
        var existing = new SavingsProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = "DOWN PAYMENT",
            Type = "Existing",
            AccountName = "Existing account",
            GeneralLedgerCode = "9999",
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        db.SavingsProducts.Add(existing);
        await db.SaveChangesAsync();

        var seeder = new ConfigurationSeeder(db);
        var result = await seeder.SeedAsync(institutionId);

        Assert.Equal(0, result.SavingsProductsCreated);
        Assert.Equal(1, result.SavingsProductsExisting);
        var stored = Assert.Single(await db.SavingsProducts.AsNoTracking().ToListAsync());
        Assert.Equal(existing.Id, stored.Id);
        Assert.Equal("Existing", stored.Type);
        Assert.Equal("Existing account", stored.AccountName);
        Assert.Equal("9999", stored.GeneralLedgerCode);

        var otherInstitutionId = Guid.NewGuid();
        var otherResult = await seeder.SeedAsync(otherInstitutionId);
        Assert.Equal(1, otherResult.SavingsProductsCreated);
        Assert.Equal(2, await db.SavingsProducts.CountAsync());
        var other = Assert.Single(
            await db.SavingsProducts.AsNoTracking()
                .Where(product => product.InstitutionId == otherInstitutionId)
                .ToListAsync());
        Assert.Equal("DOWN PAYMENT", other.Name);
        Assert.Equal("Deposits", other.Type);
        Assert.Null(other.AccountNumber);
    }

    [Fact]
    public async Task Excludes_all_deferred_categories_and_personal_data()
    {
        await using var db = CreateDatabase();
        await new ConfigurationSeeder(db).SeedAsync(Guid.NewGuid());

        Assert.Single(await db.SavingsProducts.AsNoTracking().ToListAsync());
        Assert.Empty(await db.SavingsProductCharges.AsNoTracking().ToListAsync());
        Assert.Empty(db.CreditProductPolicies);
        Assert.Empty(db.MembershipPolicies);
        Assert.Empty(db.Holidays);
        Assert.Empty(db.Branches);
        Assert.Empty(db.BranchScheduleDays);
        Assert.Empty(db.BranchSpecialDates);
        Assert.Empty(db.AccountingSettings);
        Assert.Empty(db.AccountingCategories);
        Assert.Empty(db.TaxRates);
        Assert.Empty(db.TaxComponents);
        Assert.Empty(db.LoanProductCharges);
        Assert.Empty(db.RoleAccessGrants);
        Assert.Empty(db.Clients);
        Assert.Empty(db.Users);
        Assert.Empty(db.Roles);
        Assert.DoesNotContain("DEMO_ROLE_READONLY", ExpectedRoleNames);
        Assert.DoesNotContain("Admin User", ExpectedRoleNames);
        Assert.All(await db.FinancialYears.AsNoTracking().ToListAsync(), year => Assert.Null(year.TenantId));
    }

    [Fact]
    public async Task Defers_roles_until_a_user_exists_then_creates_names_only_roles()
    {
        await using var db = CreateDatabase();
        var institutionId = Guid.NewGuid();
        var seeder = new ConfigurationSeeder(db);

        var beforeUsers = await seeder.SeedAsync(institutionId);
        Assert.True(beforeUsers.RolesDeferred);
        Assert.Empty(db.Roles);

        db.Users.Add(new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = "synthetic@example.invalid",
            NormalizedUserName = "SYNTHETIC@EXAMPLE.INVALID",
            Email = "synthetic@example.invalid",
            NormalizedEmail = "SYNTHETIC@EXAMPLE.INVALID",
            ConcurrencyStamp = Guid.NewGuid().ToString()
        });
        await db.SaveChangesAsync();

        var afterUsers = await seeder.SeedAsync(institutionId);
        Assert.Equal(17, afterUsers.RolesCreated);
        Assert.Equal(0, afterUsers.CreatedRows - afterUsers.RolesCreated);

        var roles = await db.Roles.AsNoTracking().ToListAsync();
        Assert.Equal(17, roles.Count);
        Assert.Equal(
            ExpectedRoleNames.OrderBy(name => name, StringComparer.Ordinal),
            roles.Select(role => role.Name).OrderBy(name => name, StringComparer.Ordinal));
        Assert.Contains(roles, role => role.Name == "Admin");
        Assert.DoesNotContain(roles, role => role.Name == "DEMO_ROLE_READONLY");
        Assert.Empty(db.RoleAccessGrants);

        var repeated = await seeder.SeedAsync(institutionId);
        Assert.Equal(0, repeated.RolesCreated);
        Assert.Equal(17, repeated.RolesExisting);
        Assert.Equal(17, await db.Roles.CountAsync());
    }

    [Fact]
    public async Task Rejects_an_empty_institution_id()
    {
        await using var db = CreateDatabase();
        var seeder = new ConfigurationSeeder(db);

        await Assert.ThrowsAsync<ArgumentException>(() => seeder.SeedAsync(Guid.Empty));
        Assert.Equal(0, await db.LoanProducts.CountAsync());
        Assert.Equal(0, await db.Roles.CountAsync());
    }

    private static async Task<string> SnapshotAsync(EnterpriseDbContext db)
    {
        var products = await db.LoanProducts.AsNoTracking().OrderBy(item => item.Name).ToListAsync();
        var groups = await db.CoaGroups.AsNoTracking().OrderBy(item => item.Code).ToListAsync();
        var ledgers = await db.CoaLedgers.AsNoTracking()
            .OrderBy(item => item.Code)
            .ThenBy(item => item.Name)
            .ToListAsync();
        var accounts = await db.CashBankAccounts.AsNoTracking()
            .OrderBy(item => item.AccountNumber)
            .ToListAsync();
        var years = await db.FinancialYears.AsNoTracking()
            .OrderBy(item => item.FyStart)
            .ThenBy(item => item.FyEnd)
            .ToListAsync();
        var savingsProducts = await db.SavingsProducts.AsNoTracking().OrderBy(item => item.Name).ToListAsync();
        var roles = await db.Roles.AsNoTracking().OrderBy(item => item.Name).ToListAsync();
        return JsonSerializer.Serialize(
            new { products, groups, ledgers, accounts, years, savingsProducts, roles });
    }
}

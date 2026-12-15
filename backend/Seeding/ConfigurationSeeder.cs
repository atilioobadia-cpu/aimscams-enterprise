using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Seeding;

/// <summary>
/// Idempotent seeder for the approved configuration-only manifest. Existing
/// rows are matched by stable keys and left untouched; the seeder never
/// updates values and never writes personal, tenant or transaction data.
/// </summary>
public sealed class ConfigurationSeeder(EnterpriseDbContext db)
{
    public async Task<ConfigurationSeedResult> SeedAsync(
        Guid institutionId,
        CancellationToken cancellationToken = default)
    {
        if (institutionId == Guid.Empty)
        {
            throw new ArgumentException("A valid institution ID is required.");
        }

        var now = DateTimeOffset.UtcNow;
        var result = new ConfigurationSeedResult();

        var groupsByCode = await SeedCoaGroupsAsync(institutionId, now, result, cancellationToken);
        var ledgersByCode = await SeedCoaLedgersAsync(institutionId, groupsByCode, now, result, cancellationToken);
        await SeedLoanProductsAsync(institutionId, now, result, ledgersByCode, cancellationToken);
        await SeedCashBankAccountsAsync(institutionId, now, result, cancellationToken);
        await SeedFinancialYearsAsync(institutionId, now, result, cancellationToken);
        await SeedSavingsProductsAsync(institutionId, now, result, cancellationToken);
        await SeedRolesAsync(result, cancellationToken);

        if (result.CreatedRows > 0)
        {
            await db.SaveChangesAsync(cancellationToken);
        }

        return result;
    }

    private async Task SeedLoanProductsAsync(
        Guid institutionId,
        DateTimeOffset now,
        ConfigurationSeedResult result,
        IReadOnlyDictionary<string, Guid> ledgersByCode,
        CancellationToken cancellationToken)
    {
        var existingNames = await db.LoanProducts
            .AsNoTracking()
            .Where(product => product.InstitutionId == institutionId)
            .OrderBy(product => product.CreatedAt)
            .ThenBy(product => product.Id)
            .Select(product => product.Name)
            .ToListAsync(cancellationToken);
        var names = new HashSet<string>(existingNames, StringComparer.Ordinal);

        foreach (var seed in ConfigurationSeedData.LoanProducts)
        {
            if (!names.Add(seed.Name))
            {
                result.LoanProductsExisting++;
                continue;
            }

            db.LoanProducts.Add(CreateLoanProduct(institutionId, seed, now, ledgersByCode));
            result.LoanProductsCreated++;
        }
    }

    private static LoanProduct CreateLoanProduct(
        Guid institutionId,
        SeedLoanProduct seed,
        DateTimeOffset now,
        IReadOnlyDictionary<string, Guid> ledgersByCode)
    {
        var product = new LoanProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = seed.Name,
            Status = "Active",
            LoanType = seed.LoanType,
            MinimumLoanAmount = seed.MinimumLoanAmount,
            MaximumLoanAmount = seed.MaximumLoanAmount,
            TenureMin = seed.TenureMin,
            TenureMax = seed.TenureMax,
            TenureUnit = seed.TenureUnit,
            InterestOnGracePeriod = false,
            MultiplierOnSavings = 1,
            MultiplierOnShares = 1,
            BeforeDueDateNotificationDays = 0,
            GracePeriodBeforeArrear = 0,
            OverDueDateNotificationDays = 0,
            DaysBeforeNPA = 0,
            AfterDefaultNotificationDays = 0,
            EnableMultipleDisbursements = false,
            QuickLoan = false,
            ExcludeHolidaysOnArrears = false,
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            FixedYearlyInterest = false,
            ConfigureType = "Accrual",
            AccrualInterestCalculationTerm = "On Due Date",
            RepaymentStrategy = "Charges, Interest and Principal",
            AdvancePaymentsAdjustment = "Adjust Next Installment",
            CreatedAt = now,
            UpdatedAt = now
        };

        // N.A. values are omitted so the existing non-nullable schema defaults
        // remain in place; documented values are assigned explicitly.
        if (seed.Guarantors is not null)
        {
            product.Guarantors = seed.Guarantors;
            product.MinimumGuarantors = seed.MinimumGuarantors!.Value;
            product.CollateralType = seed.CollateralType!;
            product.CollateralRatio = seed.CollateralRatio!.Value;
        }

        if (seed.InterestIncomeLedgerCode is not null &&
            ledgersByCode.TryGetValue(seed.InterestIncomeLedgerCode, out var interestLedgerId))
        {
            product.InterestIncomeLedgerId = interestLedgerId;
        }
        if (seed.ManagementFeeLedgerCode is not null &&
            ledgersByCode.TryGetValue(seed.ManagementFeeLedgerCode, out var feeLedgerId))
        {
            product.ManagementFeeLedgerId = feeLedgerId;
        }
        if (seed.ManagementFeeRatePercent is not null)
        {
            product.ManagementFeeRatePercent = seed.ManagementFeeRatePercent;
        }

        return product;
    }

    private async Task<Dictionary<string, CoaGroup>> SeedCoaGroupsAsync(
        Guid institutionId,
        DateTimeOffset now,
        ConfigurationSeedResult result,
        CancellationToken cancellationToken)
    {
        var existingGroups = await db.CoaGroups
            .AsNoTracking()
            .Where(group => group.InstitutionId == institutionId)
            .OrderBy(group => group.CreatedAt)
            .ThenBy(group => group.Id)
            .ToListAsync(cancellationToken);

        var groupsByCode = new Dictionary<string, CoaGroup>(StringComparer.Ordinal);
        foreach (var group in existingGroups)
        {
            groupsByCode.TryAdd(group.Code, group);
        }

        for (var index = 0; index < ConfigurationSeedData.CoaGroups.Count; index++)
        {
            var seed = ConfigurationSeedData.CoaGroups[index];
            if (groupsByCode.ContainsKey(seed.Code))
            {
                result.CoaGroupsExisting++;
                continue;
            }

            var group = new CoaGroup
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                Name = seed.Name,
                Code = seed.Code,
                GroupType = seed.GroupType,
                SortOrder = index + 1,
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            };
            db.CoaGroups.Add(group);
            groupsByCode.Add(seed.Code, group);
            result.CoaGroupsCreated++;
        }

        return groupsByCode;
    }

    private async Task<Dictionary<string, Guid>> SeedCoaLedgersAsync(
        Guid institutionId,
        IReadOnlyDictionary<string, CoaGroup> groupsByCode,
        DateTimeOffset now,
        ConfigurationSeedResult result,
        CancellationToken cancellationToken)
    {
        var ledgersByCode = new Dictionary<string, Guid>(StringComparer.Ordinal);

        var existingLedgers = await db.CoaLedgers
            .AsNoTracking()
            .Where(ledger => ledger.InstitutionId == institutionId)
            .OrderBy(ledger => ledger.CreatedAt)
            .ThenBy(ledger => ledger.Id)
            .ToListAsync(cancellationToken);

        var keys = new HashSet<(Guid GroupId, string Code, string Name)>();
        foreach (var ledger in existingLedgers)
        {
            keys.Add((ledger.GroupId, ledger.Code, ledger.Name));
            ledgersByCode[ledger.Code] = ledger.Id;
        }

        foreach (var seed in ConfigurationSeedData.CoaLedgers)
        {
            var groupId = groupsByCode[seed.GroupCode].Id;
            if (!keys.Add((groupId, seed.Code, seed.Name)))
            {
                result.CoaLedgersExisting++;
                continue;
            }

            var ledgerId = Guid.NewGuid();
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = ledgerId,
                InstitutionId = institutionId,
                GroupId = groupId,
                Name = seed.Name,
                Code = seed.Code,
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            });
            ledgersByCode[seed.Code] = ledgerId;
            result.CoaLedgersCreated++;
        }
        return ledgersByCode;
    }

    private async Task SeedCashBankAccountsAsync(
        Guid institutionId,
        DateTimeOffset now,
        ConfigurationSeedResult result,
        CancellationToken cancellationToken)
    {
        var existingNumbers = await db.CashBankAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .OrderBy(account => account.CreatedAt)
            .ThenBy(account => account.Id)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);
        var accountNumbers = new HashSet<string>(existingNumbers, StringComparer.Ordinal);

        foreach (var seed in ConfigurationSeedData.CashBankAccounts)
        {
            if (!accountNumbers.Add(seed.AccountNumber))
            {
                result.CashBankAccountsExisting++;
                continue;
            }

            db.CashBankAccounts.Add(new CashBankAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                AccountNumber = seed.AccountNumber,
                Name = seed.Name,
                Type = seed.Type,
                AccountCode = seed.AccountCode,
                CreatedAt = now,
                UpdatedAt = now
            });
            result.CashBankAccountsCreated++;
        }
    }

    private async Task SeedFinancialYearsAsync(
        Guid institutionId,
        DateTimeOffset now,
        ConfigurationSeedResult result,
        CancellationToken cancellationToken)
    {
        var existingYears = await db.FinancialYears
            .AsNoTracking()
            .Where(year => year.InstitutionId == institutionId)
            .OrderBy(year => year.CreatedAt)
            .ThenBy(year => year.Id)
            .Select(year => new { year.Label, year.FyStart, year.FyEnd })
            .ToListAsync(cancellationToken);
        var keys = new HashSet<(string Label, DateOnly Start, DateOnly End)>(
            existingYears.Select(year => (year.Label, year.FyStart, year.FyEnd)));

        foreach (var seed in ConfigurationSeedData.FinancialYears)
        {
            if (!keys.Add((seed.Label, seed.FyStart, seed.FyEnd)))
            {
                result.FinancialYearsExisting++;
                continue;
            }

            db.FinancialYears.Add(new FinancialYear
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                Label = seed.Label,
                FyStart = seed.FyStart,
                FyEnd = seed.FyEnd,
                IsActive = seed.IsActive,
                CreatedAt = now,
                UpdatedAt = now
            });
            result.FinancialYearsCreated++;
        }
    }

    private async Task SeedSavingsProductsAsync(
        Guid institutionId,
        DateTimeOffset now,
        ConfigurationSeedResult result,
        CancellationToken cancellationToken)
    {
        // InstitutionId + Name is the schema's unique key for savings products.
        var existingNames = await db.SavingsProducts
            .AsNoTracking()
            .Where(product => product.InstitutionId == institutionId)
            .OrderBy(product => product.CreatedAt)
            .ThenBy(product => product.Id)
            .Select(product => product.Name)
            .ToListAsync(cancellationToken);
        var names = new HashSet<string>(existingNames, StringComparer.Ordinal);

        foreach (var seed in ConfigurationSeedData.SavingsProducts)
        {
            if (!names.Add(seed.Name))
            {
                result.SavingsProductsExisting++;
                continue;
            }

            db.SavingsProducts.Add(CreateSavingsProduct(institutionId, seed, now));
            result.SavingsProductsCreated++;
        }
    }

    private static SavingsProduct CreateSavingsProduct(
        Guid institutionId,
        SeedSavingsProduct seed,
        DateTimeOffset now)
    {
        return new SavingsProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = seed.Name,
            Type = seed.Type,
            AccountName = seed.AccountName,
            GeneralLedgerCode = seed.GeneralLedgerCode,
            MinimumBalance = seed.MinimumBalance,
            MinimumTransactionAmount = seed.MinimumTransactionAmount,
            MaximumTransactionAmount = seed.MaximumTransactionAmount,
            AllowedAsGuarantor = seed.AllowedAsGuarantor,
            AllowedAsCollateral = seed.AllowedAsCollateral,
            PrimaryAccount = seed.PrimaryAccount,
            AllowedMultipleAccounts = seed.AllowedMultipleAccounts,
            AllowInterestPayout = seed.AllowInterestPayout,
            AddChargesOnTransfer = seed.AddChargesOnTransfer,
            CreatedAt = now,
            UpdatedAt = now
        };
    }

    private async Task SeedRolesAsync(
        ConfigurationSeedResult result,
        CancellationToken cancellationToken)
    {
        // FirstAdministrator refuses to bootstrap when any role exists. Roles
        // are seeded only after a user store exists.
        if (!await db.Users.AnyAsync(cancellationToken))
        {
            result.RolesDeferred = true;
            return;
        }

        var existingRoles = await db.Roles
            .AsNoTracking()
            .OrderBy(role => role.Id)
            .ToListAsync(cancellationToken);
        var normalizedNames = new HashSet<string>(
            existingRoles
                .Where(role => role.Name is not null)
                .Select(role => role.NormalizedName ?? role.Name!.ToUpperInvariant()),
            StringComparer.OrdinalIgnoreCase);

        foreach (var name in ConfigurationSeedData.RoleNames)
        {
            var normalized = name.ToUpperInvariant();
            if (!normalizedNames.Add(normalized))
            {
                result.RolesExisting++;
                continue;
            }

            db.Roles.Add(new IdentityRole<Guid>(name)
            {
                Id = Guid.NewGuid(),
                NormalizedName = normalized,
                ConcurrencyStamp = Guid.NewGuid().ToString()
            });
            result.RolesCreated++;
        }
    }
}

public sealed record ConfigurationSeedResult
{
    public int LoanProductsCreated { get; set; }
    public int CoaGroupsCreated { get; set; }
    public int CoaLedgersCreated { get; set; }
    public int CashBankAccountsCreated { get; set; }
    public int FinancialYearsCreated { get; set; }
    public int SavingsProductsCreated { get; set; }
    public int RolesCreated { get; set; }
    public int LoanProductsExisting { get; set; }
    public int CoaGroupsExisting { get; set; }
    public int CoaLedgersExisting { get; set; }
    public int CashBankAccountsExisting { get; set; }
    public int FinancialYearsExisting { get; set; }
    public int SavingsProductsExisting { get; set; }
    public int RolesExisting { get; set; }
    public bool RolesDeferred { get; set; }

    public int CreatedRows => LoanProductsCreated + CoaGroupsCreated + CoaLedgersCreated +
        CashBankAccountsCreated + FinancialYearsCreated + SavingsProductsCreated + RolesCreated;

    public int ExistingRows => LoanProductsExisting + CoaGroupsExisting + CoaLedgersExisting +
        CashBankAccountsExisting + FinancialYearsExisting + SavingsProductsExisting + RolesExisting;
}

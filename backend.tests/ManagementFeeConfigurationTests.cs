using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class ManagementFeeConfigurationTests
{
    private static Guid AddInterestLedger(EnterpriseDbContext db, Guid institution)
    {
        var groupId = Guid.NewGuid(); var ledgerId = Guid.NewGuid();
        db.CoaGroups.Add(new CoaGroup { Id = groupId, InstitutionId = institution, Name = "Interest Income", GroupType = "Income", IsActive = true });
        db.CoaLedgers.Add(new CoaLedger { Id = ledgerId, InstitutionId = institution, GroupId = groupId, Name = "Interest Income", Code = "4001", IsActive = true });
        return ledgerId;
    }

    private static LoanProduct ConfiguredProduct(string name, decimal? feeRate = null, Guid? feeLedgerId = null) => new()
    {
        Name = name,
        MinimumLoanAmount = 100_000,
        MaximumLoanAmount = 5_000_000,
        TenureMin = 1,
        TenureMax = 24,
        TenureUnit = "Months",
        InterestRate = 3.5m,
        InterestRateType = "Fixed",
        InterestRatePeriod = "Month",
        InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
        RepaymentStrategy = "Charges, Interest and Principal",
        ConfigureType = "Accrual",
        AccrualInterestCalculationTerm = "On Due Date",
        GracePeriod = 0,
        ManagementFeeRatePercent = feeRate,
        ManagementFeeLedgerId = feeLedgerId
    };
    [Fact]
    public async Task Concurrent_fee_update_rejects_stale_tracked_terms()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var institutionId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        await using var staleDb = new EnterpriseDbContext(options);
        staleDb.CoaGroups.Add(new CoaGroup { Id = groupId, InstitutionId = institutionId, GroupType = "Income" });
        staleDb.CoaLedgers.Add(new CoaLedger { Id = ledgerId, InstitutionId = institutionId, GroupId = groupId });
        staleDb.LoanProducts.Add(new LoanProduct { Id = productId, InstitutionId = institutionId, Name = "Product" });
        await staleDb.SaveChangesAsync();
        var initialVersion = (await staleDb.LoanProducts.SingleAsync()).UpdatedAt;
        await using var otherDb = new EnterpriseDbContext(options);
        var otherService = new LoanProductService(otherDb);
        await otherService.ConfigureManagementFeeAsync(institutionId, Guid.NewGuid(), productId,
            new ManagementFeeConfigurationRequest(5m, ledgerId, initialVersion), CancellationToken.None);

        var staleService = new LoanProductService(staleDb);
        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() =>
            staleService.ConfigureManagementFeeAsync(institutionId, Guid.NewGuid(), productId,
                new ManagementFeeConfigurationRequest(8m, ledgerId, initialVersion), CancellationToken.None));
        await using var verifyDb = new EnterpriseDbContext(options);
        Assert.Equal(5m, (await verifyDb.LoanProducts.SingleAsync()).ManagementFeeRatePercent);
    }

    [Fact]
    public async Task Product_update_rejects_explicit_fee_changes_instead_of_ignoring_them()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var interestLedgerId = AddInterestLedger(db, institution);
        var product = ConfiguredProduct("Original");
        product.Id = Guid.NewGuid();
        product.InstitutionId = institution;
        product.InterestIncomeLedgerId = interestLedgerId;
        product.ManagementFeeRatePercent = 5m;
        product.ManagementFeeLedgerId = ledgerId;
        db.LoanProducts.Add(product);
        await db.SaveChangesAsync();
        var service = new LoanProductService(db);
        var edit = await service.GetByIdAsync(institution, product.Id, CancellationToken.None);
        Assert.NotNull(edit);
        edit.Name = "Changed";
        edit.ManagementFeeRatePercent = 8m;

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.UpdateAsync(institution, product.Id, edit, CancellationToken.None));
        db.ChangeTracker.Clear();
        var saved = await db.LoanProducts.SingleAsync();
        Assert.Equal("Original", saved.Name);
        Assert.Equal(5m, saved.ManagementFeeRatePercent);
        Assert.Equal(ledgerId, saved.ManagementFeeLedgerId);
    }

    [Fact]
    public async Task Product_edit_preserves_management_fee_terms()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var interestLedgerId = AddInterestLedger(db, institution);
        var product = ConfiguredProduct("Original");
        product.Id = Guid.NewGuid();
        product.InstitutionId = institution;
        product.InterestIncomeLedgerId = interestLedgerId;
        product.ManagementFeeRatePercent = 5m;
        product.ManagementFeeLedgerId = ledgerId;
        db.LoanProducts.Add(product);
        await db.SaveChangesAsync();
        var service = new LoanProductService(db);
        var edit = await service.GetByIdAsync(institution, product.Id, CancellationToken.None);
        Assert.NotNull(edit);
        edit.Name = "Edited";
        edit.ManagementFeeRatePercent = null;
        edit.ManagementFeeLedgerId = null;

        await service.UpdateAsync(institution, product.Id, edit, CancellationToken.None);
        db.ChangeTracker.Clear();
        var saved = await db.LoanProducts.SingleAsync();
        Assert.Equal("Edited", saved.Name);
        Assert.Equal(5m, saved.ManagementFeeRatePercent);
        Assert.Equal(ledgerId, saved.ManagementFeeLedgerId);
    }

    [Fact]
    public async Task Product_fee_requires_active_income_ledger_in_same_institution()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var incomeGroup = new CoaGroup { Id = Guid.NewGuid(), InstitutionId = institution, GroupType = "Income", IsActive = true };
        var ledger = new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = incomeGroup.Id, IsActive = true };
        db.CoaGroups.Add(incomeGroup);
        db.CoaLedgers.Add(ledger);
        var interestLedger = new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = incomeGroup.Id, Name = "Interest Income", Code = "4001", IsActive = true };
        db.CoaLedgers.Add(interestLedger);
        await db.SaveChangesAsync();
        var service = new LoanProductService(db);

        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            ConfiguredProduct("Missing ledger", 5m), CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            ConfiguredProduct("Other ledger", 5m, Guid.NewGuid()), CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            ConfiguredProduct("Invalid rate", 101m, ledger.Id), CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            ConfiguredProduct("Missing rate", null, ledger.Id), CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(Guid.NewGuid(), Guid.NewGuid(),
            ConfiguredProduct("Wrong institution", 5m, ledger.Id), CancellationToken.None));
        ledger.IsActive = false;
        await db.SaveChangesAsync();
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            ConfiguredProduct("Inactive ledger", 5m, ledger.Id), CancellationToken.None));
        ledger.IsActive = true;
        await db.SaveChangesAsync();
        var configured = ConfiguredProduct("Configured", 5m, ledger.Id);
        configured.InterestIncomeLedgerId = interestLedger.Id;
        var product = await service.CreateAsync(institution, Guid.NewGuid(), configured, CancellationToken.None);
        Assert.Equal(5m, product.ManagementFeeRatePercent);
        Assert.Equal(ledger.Id, product.ManagementFeeLedgerId);
    }
}

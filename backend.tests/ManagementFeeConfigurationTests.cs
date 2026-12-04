using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class ManagementFeeConfigurationTests
{
    [Fact]
    public async Task Product_update_rejects_explicit_fee_changes_instead_of_ignoring_them()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var product = new LoanProduct
        {
            Id = Guid.NewGuid(), InstitutionId = institution, Name = "Original",
            ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = ledgerId
        };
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
    public async Task Legacy_product_edit_preserves_management_fee_terms()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var product = new LoanProduct
        {
            Id = Guid.NewGuid(), InstitutionId = institution, Name = "Original",
            ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = ledgerId
        };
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
        await db.SaveChangesAsync();
        var service = new LoanProductService(db);

        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            new LoanProduct { Name = "Missing ledger", ManagementFeeRatePercent = 5m }, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            new LoanProduct { Name = "Other ledger", ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = Guid.NewGuid() }, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            new LoanProduct { Name = "Invalid rate", ManagementFeeRatePercent = 101m, ManagementFeeLedgerId = ledger.Id }, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            new LoanProduct { Name = "Missing rate", ManagementFeeLedgerId = ledger.Id }, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(Guid.NewGuid(), Guid.NewGuid(),
            new LoanProduct { Name = "Wrong institution", ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = ledger.Id }, CancellationToken.None));
        ledger.IsActive = false;
        await db.SaveChangesAsync();
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution, Guid.NewGuid(),
            new LoanProduct { Name = "Inactive ledger", ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = ledger.Id }, CancellationToken.None));
        ledger.IsActive = true;
        await db.SaveChangesAsync();
        var product = await service.CreateAsync(institution, Guid.NewGuid(),
            new LoanProduct { Name = "Configured", ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = ledger.Id }, CancellationToken.None);
        Assert.Equal(5m, product.ManagementFeeRatePercent);
        Assert.Equal(ledger.Id, product.ManagementFeeLedgerId);
    }
}

using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanProductChargeConcurrencyTests
{
    [Fact]
    public async Task Stale_product_edit_cannot_overwrite_a_newer_charge()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institutionId = Guid.NewGuid();
        var product = new LoanProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = "Synthetic product",
            InterestRatePeriod = "Month",
            Charges = [new LoanProductCharge { Id = Guid.NewGuid(), ChargeName = "Synthetic fee", Value = 5 }]
        };
        db.LoanProducts.Add(product);
        await db.SaveChangesAsync();
        var service = new LoanProductService(db);
        var stale = await service.GetByIdAsync(institutionId, product.Id, CancellationToken.None);
        Assert.NotNull(stale);
        product.Charges[0].Value = 7;
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.UpdateAsync(institutionId, product.Id, stale, CancellationToken.None));
        db.ChangeTracker.Clear();
        var stored = await db.LoanProductCharges.SingleAsync();
        Assert.Equal(7, stored.Value);
    }

    [Fact]
    public async Task Product_edit_keeps_existing_charge_identity()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institutionId = Guid.NewGuid();
        var chargeId = Guid.NewGuid();
        var product = new LoanProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = "Before",
            InterestRatePeriod = "Month",
            Charges = [new LoanProductCharge { Id = chargeId, ChargeName = "Synthetic fee", Value = 5 }]
        };
        db.LoanProducts.Add(product);
        await db.SaveChangesAsync();
        var service = new LoanProductService(db);
        var edit = await service.GetByIdAsync(institutionId, product.Id, CancellationToken.None);
        Assert.NotNull(edit);
        edit.Name = "After";

        await service.UpdateAsync(institutionId, product.Id, edit, CancellationToken.None);
        db.ChangeTracker.Clear();
        var charge = await db.LoanProductCharges.SingleAsync();
        Assert.Equal(chargeId, charge.Id);
        Assert.Equal(5, charge.Value);
    }
}

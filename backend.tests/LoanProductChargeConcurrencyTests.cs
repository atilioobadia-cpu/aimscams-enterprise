using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanProductChargeConcurrencyTests
{
    private static Guid AddInterestLedger(EnterpriseDbContext db, Guid institution)
    {
        var groupId = Guid.NewGuid(); var ledgerId = Guid.NewGuid();
        db.CoaGroups.Add(new CoaGroup { Id = groupId, InstitutionId = institution, Name = "Interest Income", GroupType = "Income", IsActive = true });
        db.CoaLedgers.Add(new CoaLedger { Id = ledgerId, InstitutionId = institution, GroupId = groupId, Name = "Interest Income", Code = "4001", IsActive = true });
        return ledgerId;
    }

    private static LoanProduct ConfiguredProduct(string name) => new()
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
        GracePeriod = 0
    };
    [Fact]
    public async Task Stale_product_edit_cannot_overwrite_a_newer_charge()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institutionId = Guid.NewGuid();
        var product = ConfiguredProduct("Synthetic product");
        product.Id = Guid.NewGuid();
        product.InstitutionId = institutionId;
        product.InterestIncomeLedgerId = AddInterestLedger(db, institutionId);
        product.Charges = [new LoanProductCharge { Id = Guid.NewGuid(), ChargeName = "Synthetic fee", Value = 5 }];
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
        var product = ConfiguredProduct("Before");
        product.Id = Guid.NewGuid();
        product.InstitutionId = institutionId;
        product.InterestIncomeLedgerId = AddInterestLedger(db, institutionId);
        product.Charges = [new LoanProductCharge { Id = chargeId, ChargeName = "Synthetic fee", Value = 5 }];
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

using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class ManagementFeeConfigurationTests
{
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

        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution,
            new LoanProduct { Name = "Missing ledger", ManagementFeeRatePercent = 5m }, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution,
            new LoanProduct { Name = "Other ledger", ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = Guid.NewGuid() }, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution,
            new LoanProduct { Name = "Invalid rate", ManagementFeeRatePercent = 101m, ManagementFeeLedgerId = ledger.Id }, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution,
            new LoanProduct { Name = "Missing rate", ManagementFeeLedgerId = ledger.Id }, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(Guid.NewGuid(),
            new LoanProduct { Name = "Wrong institution", ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = ledger.Id }, CancellationToken.None));
        ledger.IsActive = false;
        await db.SaveChangesAsync();
        await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(institution,
            new LoanProduct { Name = "Inactive ledger", ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = ledger.Id }, CancellationToken.None));
        ledger.IsActive = true;
        await db.SaveChangesAsync();
        var product = await service.CreateAsync(institution,
            new LoanProduct { Name = "Configured", ManagementFeeRatePercent = 5m, ManagementFeeLedgerId = ledger.Id }, CancellationToken.None);
        Assert.Equal(5m, product.ManagementFeeRatePercent);
        Assert.Equal(ledger.Id, product.ManagementFeeLedgerId);
    }
}

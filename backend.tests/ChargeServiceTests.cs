using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class ChargeServiceTests
{
    [Fact]
    public async Task Repayment_time_charges_for_a_product_must_share_one_income_ledger()
    {
        var institutionId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var firstLedgerId = Guid.NewGuid();
        var secondLedgerId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        db.CoaGroups.Add(new CoaGroup { Id = groupId, InstitutionId = institutionId, Name = "Income", Code = "4", GroupType = "Income", IsActive = true });
        db.CoaLedgers.AddRange(
            new CoaLedger { Id = firstLedgerId, InstitutionId = institutionId, GroupId = groupId, Code = "4101", Name = "Fee A", IsActive = true },
            new CoaLedger { Id = secondLedgerId, InstitutionId = institutionId, GroupId = groupId, Code = "4102", Name = "Fee B", IsActive = true });
        db.LoanProducts.Add(new LoanProduct { Id = productId, InstitutionId = institutionId, Name = "Product" });
        await db.SaveChangesAsync();

        var service = new ChargeService(db);
        await service.CreateAsync(institutionId, productId, NewCharge("Fee one", firstLedgerId), CancellationToken.None);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.CreateAsync(institutionId, productId, NewCharge("Fee two", secondLedgerId), CancellationToken.None));
        Assert.Single(await db.LoanProductCharges.ToListAsync());
    }

    private static LoanProductCharge NewCharge(string name, Guid ledgerId) => new()
    {
        ChargeName = name,
        ChargeFeeType = "Fixed",
        Component = "Loan Amount",
        PaymentMode = "Payment Upon Loan Repayment",
        Value = 100,
        IncomeLedgerId = ledgerId
    };
}

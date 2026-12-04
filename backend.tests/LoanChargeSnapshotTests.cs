using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanChargeSnapshotTests
{
    [Fact]
    public async Task Product_charge_changes_do_not_rewrite_existing_loan_terms()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var institution = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var applicationId = Guid.NewGuid();
        await using var db = new EnterpriseDbContext(options);
        db.Clients.Add(new Client { Id = clientId, InstitutionId = institution, FullName = "Synthetic member", ReferenceNo = "TEST" });
        db.LoanProducts.Add(new LoanProduct
        {
            Id = productId, InstitutionId = institution, Name = "Synthetic loan", Status = "Active",
            Charges = [new LoanProductCharge { Id = Guid.NewGuid(), ChargeName = "Management fee",
                ChargeFeeType = "Percentage", Component = "Loan Amount", Value = 5 }]
        });
        db.LoanApplications.Add(new LoanApplication
        {
            Id = applicationId, InstitutionId = institution, ClientId = clientId, ProductId = productId,
            PrincipalAmount = 1000m, Status = "Approved"
        });
        await db.SaveChangesAsync();

        var (account, error) = await new LoanAccountService(db).CreateFromApprovedApplicationAsync(
            institution, applicationId, Guid.NewGuid(), CancellationToken.None);
        Assert.Null(error);
        Assert.NotNull(account);
        var copiedCharge = Assert.Single(account.Charges);
        Assert.Equal(5, copiedCharge.Value);

        var productCharge = await db.LoanProductCharges.SingleAsync();
        productCharge.Value = 7;
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();
        var savedCharge = await db.LoanAccountCharges.SingleAsync(charge => charge.LoanAccountId == account.Id);
        Assert.Equal(5, savedCharge.Value);
    }
}

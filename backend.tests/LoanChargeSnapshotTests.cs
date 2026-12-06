using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanChargeSnapshotTests
{
    [Fact]
    public async Task Product_without_rate_period_cannot_create_a_loan_account()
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
            Id = productId,
            InstitutionId = institution,
            Name = "Synthetic loan",
            Status = "Active",
            MinimumLoanAmount = 1,
            MaximumLoanAmount = 1_000,
            TenureMin = 1,
            TenureMax = 12,
            TenureUnit = "Months",
            InterestRateType = "Fixed"
        });
        db.LoanApplications.Add(new LoanApplication
        {
            Id = applicationId,
            InstitutionId = institution,
            ClientId = clientId,
            ProductId = productId,
            PrincipalAmount = 100m,
            Tenure = 1,
            TenurePeriod = "Months",
            Status = "Approved"
        });
        await db.SaveChangesAsync();

        var (account, error) = await new LoanAccountService(db, TimeProvider.System).CreateFromApprovedApplicationAsync(
            institution, applicationId, Guid.NewGuid(), CancellationToken.None);

        Assert.Null(account);
        Assert.Equal("Configure an interest rate period on the loan product before approving this application.", error);
        Assert.Empty(await db.LoanAccounts.ToListAsync());
    }

    [Fact]
    public async Task Product_charge_changes_do_not_rewrite_existing_loan_terms()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var institution = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var applicationId = Guid.NewGuid();
        var feeLedgerId = Guid.NewGuid();
        await using var db = new EnterpriseDbContext(options);
        db.Clients.Add(new Client { Id = clientId, InstitutionId = institution, FullName = "Synthetic member", ReferenceNo = "TEST" });
        db.LoanProducts.Add(new LoanProduct
        {
            Id = productId,
            InstitutionId = institution,
            Name = "Synthetic loan",
            Status = "Active",
            MinimumLoanAmount = 1m,
            MaximumLoanAmount = 1_000m,
            TenureMin = 1,
            TenureMax = 12,
            TenureUnit = "Months",
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            ManagementFeeRatePercent = 5m,
            ManagementFeeLedgerId = feeLedgerId,
            Charges = [new LoanProductCharge { Id = Guid.NewGuid(), ChargeName = "Management fee",
                ChargeFeeType = "Percentage", Component = "Loan Amount", Value = 5 }]
        });
        db.LoanApplications.Add(new LoanApplication
        {
            Id = applicationId,
            InstitutionId = institution,
            ClientId = clientId,
            ProductId = productId,
            PrincipalAmount = 1000m,
            Tenure = 1,
            TenurePeriod = "Months",
            InterestRatePeriod = "Month",
            Status = "Approved"
        });
        await db.SaveChangesAsync();

        var (account, error) = await new LoanAccountService(db, TimeProvider.System).CreateFromApprovedApplicationAsync(
            institution, applicationId, Guid.NewGuid(), CancellationToken.None);
        Assert.Null(error);
        Assert.NotNull(account);
        Assert.Equal(5m, account.ManagementFeeRatePercent);
        Assert.Equal(feeLedgerId, account.ManagementFeeLedgerId);
        var copiedCharge = Assert.Single(account.Charges);
        Assert.Equal(5, copiedCharge.Value);

        var productCharge = await db.LoanProductCharges.SingleAsync();
        productCharge.Value = 7;
        var storedProduct = await db.LoanProducts.SingleAsync(item => item.Id == productId);
        storedProduct.ManagementFeeRatePercent = 9m;
        storedProduct.ManagementFeeLedgerId = Guid.NewGuid();
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();
        var savedCharge = await db.LoanAccountCharges.SingleAsync(charge => charge.LoanAccountId == account.Id);
        Assert.Equal(5, savedCharge.Value);
        var savedAccount = await db.LoanAccounts.SingleAsync(item => item.Id == account.Id);
        Assert.Equal(5m, savedAccount.ManagementFeeRatePercent);
        Assert.Equal(feeLedgerId, savedAccount.ManagementFeeLedgerId);
    }
}

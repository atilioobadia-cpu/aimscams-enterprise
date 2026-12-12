using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class GuarantorLoanScopeTests
{
    [Fact]
    public async Task Amendment_and_release_reject_guarantors_from_another_loan()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institutionId = Guid.NewGuid();
        var guarantor = new LoanGuarantor
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanAccountId = Guid.NewGuid(),
            GuarantorClientId = Guid.NewGuid(),
            GuaranteedAmountMinorUnits = 100
        };
        db.LoanGuarantors.Add(guarantor);
        await db.SaveChangesAsync();
        var service = new GuarantorExposureService(db);
        var otherLoanId = Guid.NewGuid();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.AmendAsync(institutionId, otherLoanId, guarantor.Id, 50, CancellationToken.None));
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ReleaseAsync(institutionId, otherLoanId, guarantor.Id, CancellationToken.None));
        Assert.Equal(100, guarantor.GuaranteedAmountMinorUnits);
        Assert.NotNull(await db.LoanGuarantors.FindAsync(guarantor.Id));
    }
}

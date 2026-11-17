using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class FinancialYearService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<FinancialYear>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.FinancialYears
            .AsNoTracking()
            .Where(fy => fy.InstitutionId == institutionId)
            .OrderByDescending(fy => fy.StartDate)
            .ToListAsync(cancellationToken);
    }
}
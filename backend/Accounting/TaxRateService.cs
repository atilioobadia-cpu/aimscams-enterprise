using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class TaxRateService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<TaxRate>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.TaxRates
            .AsNoTracking()
            .Include(t => t.Components)
            .Where(t => t.InstitutionId == institutionId)
            .OrderBy(t => t.Name)
            .ToListAsync(cancellationToken);
    }
}
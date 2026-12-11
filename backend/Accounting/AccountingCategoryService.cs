using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class AccountingCategoryService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<AccountingCategory>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.AccountingCategories
            .AsNoTracking()
            .Where(c => c.InstitutionId == institutionId)
            .OrderBy(c => c.Name)
            .ToListAsync(cancellationToken);
    }
}
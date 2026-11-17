using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class AccountingSettingsService(EnterpriseDbContext db)
{
    public async Task<AccountingSettings?> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.AccountingSettings
            .AsNoTracking()
            .SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);
    }
}
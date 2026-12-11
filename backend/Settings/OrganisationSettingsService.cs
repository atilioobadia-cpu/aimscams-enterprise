using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class OrganisationSettingsService(EnterpriseDbContext db)
{
    public async Task<OrganisationSettings?> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.OrganisationSettings
            .AsNoTracking()
            .SingleOrDefaultAsync(settings => settings.InstitutionId == institutionId, cancellationToken);
    }
}
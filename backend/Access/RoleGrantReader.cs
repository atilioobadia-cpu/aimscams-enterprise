using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class RoleGrantReader(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<AccessGrant>> GetGrantsAsync(
        Guid userId, string permission, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || string.IsNullOrWhiteSpace(permission))
        {
            return [];
        }

        var user = await db.Users.AsNoTracking()
            .Where(candidate => candidate.Id == userId && !candidate.IsDisabled)
            .Select(candidate => new { candidate.InstitutionId })
            .SingleOrDefaultAsync(cancellationToken);
        if (user is null || user.InstitutionId == Guid.Empty)
        {
            return [];
        }

        return await (from membership in db.UserRoles.AsNoTracking()
                      join grant in db.RoleAccessGrants.AsNoTracking() on membership.RoleId equals grant.RoleId
                      where membership.UserId == userId
                          && grant.InstitutionId == user.InstitutionId
                          && grant.Permission == permission
                          && ((grant.InstitutionWide && grant.BranchId == null)
                              || (!grant.InstitutionWide && grant.BranchId != null && grant.BranchId != Guid.Empty))
                      select new AccessGrant(grant.InstitutionId, grant.BranchId, grant.Permission, grant.InstitutionWide))
            .ToListAsync(cancellationToken);
    }
}

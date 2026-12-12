using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record ClientBranchScope(bool AllBranches, IReadOnlyList<Guid> BranchIds)
{
    public bool Allows(Guid? branchId) => AllBranches || (branchId.HasValue && BranchIds.Contains(branchId.Value));
}

public sealed class ClientBranchScopeService(EnterpriseDbContext db, RoleGrantReader grants)
{
    public async Task<ClientBranchScope?> GetAsync(
        StaffUser user,
        string permission,
        CancellationToken cancellationToken)
    {
        var access = await grants.GetGrantsAsync(user.Id, permission, cancellationToken);
        if (access.Count == 0) return null;

        var grantAll = access.Any(grant => grant.InstitutionWide);
        var grantedBranchIds = access.Where(grant => grant.BranchId.HasValue)
            .Select(grant => grant.BranchId!.Value).ToHashSet();

        if (grantAll && user.HasAccessToAllBranches)
            return new ClientBranchScope(true, []);

        HashSet<Guid> allowedBranchIds;
        if (user.HasAccessToAllBranches)
        {
            allowedBranchIds = grantedBranchIds;
        }
        else
        {
            var assignedBranchIds = await db.UserBranchAccesses.AsNoTracking()
                .Where(accessRow => accessRow.UserId == user.Id && accessRow.InstitutionId == user.InstitutionId)
                .Select(accessRow => accessRow.BranchId)
                .ToHashSetAsync(cancellationToken);
            allowedBranchIds = grantAll
                ? assignedBranchIds
                : grantedBranchIds.Where(assignedBranchIds.Contains).ToHashSet();
        }

        var activeBranchIds = await db.Branches.AsNoTracking()
            .Where(branch => branch.InstitutionId == user.InstitutionId && branch.IsActive && allowedBranchIds.Contains(branch.Id))
            .Select(branch => branch.Id)
            .ToListAsync(cancellationToken);
        return new ClientBranchScope(false, activeBranchIds);
    }
}

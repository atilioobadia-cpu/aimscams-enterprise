namespace Aimscams.Enterprise.Api.Access;

public sealed record AccessGrant(Guid InstitutionId, Guid? BranchId, string Permission, bool InstitutionWide);

public sealed record BranchScope(
    Guid InstitutionId,
    Guid UserId,
    bool InstitutionWide,
    IReadOnlyList<Guid> BranchIds)
{
    public static BranchScope From(Guid institutionId, Guid userId, IEnumerable<AccessGrant> grants)
    {
        var institutionGrants = grants
            .Where(grant => grant.InstitutionId == institutionId)
            .ToList();
        var institutionWide = institutionGrants.Any(grant => grant.InstitutionWide && grant.BranchId is null);
        var branchIds = institutionWide
            ? Array.Empty<Guid>()
            : institutionGrants
                .Where(grant => !grant.InstitutionWide && grant.BranchId is { } branchId && branchId != Guid.Empty)
                .Select(grant => grant.BranchId!.Value)
                .Distinct()
                .OrderBy(branchId => branchId)
                .ToArray();
        return new BranchScope(institutionId, userId, institutionWide, branchIds);
    }

    public bool Allows(Guid? branchId) =>
        branchId is { } id && id != Guid.Empty && (InstitutionWide || BranchIds.Contains(id));
}

public static class BranchAccess
{
    public static bool IsAllowed(
        IEnumerable<AccessGrant> grants,
        Guid institutionId,
        Guid branchId,
        string permission)
    {
        if (institutionId == Guid.Empty || branchId == Guid.Empty || string.IsNullOrWhiteSpace(permission))
        {
            return false;
        }

        return grants.Any(grant =>
            grant.InstitutionId == institutionId &&
            string.Equals(grant.Permission, permission, StringComparison.Ordinal) &&
            ((grant.InstitutionWide && grant.BranchId is null) ||
             (!grant.InstitutionWide && grant.BranchId == branchId)));
    }
}

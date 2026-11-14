namespace Aimscams.Enterprise.Api.Access;

public sealed record AccessGrant(Guid InstitutionId, Guid? BranchId, string Permission, bool InstitutionWide);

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

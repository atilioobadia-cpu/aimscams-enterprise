using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Field-level permission checks. Permissions are modelled as role grants with
/// codes of the form "field:{fieldKey}:{action}" (action in read/write/approve).
/// A grant of "field:*:{action}" covers all fields for that action; a grant of
/// "field:{fieldKey}:*" covers all actions for that field. When no field grants
/// exist for the institution the check is permissive (backward compatible).
/// </summary>
public sealed class FieldPermissionService(EnterpriseDbContext db)
{
    public async Task<bool> IsAllowedAsync(
        Guid userId, string fieldKey, string action, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || string.IsNullOrWhiteSpace(fieldKey) || string.IsNullOrWhiteSpace(action))
        {
            return false;
        }

        var user = await db.Users.AsNoTracking()
            .Where(u => u.Id == userId && !u.IsDisabled)
            .Select(u => new { u.InstitutionId })
            .SingleOrDefaultAsync(cancellationToken);
        if (user is null || user.InstitutionId == Guid.Empty)
        {
            return false;
        }

        // If no field-level grants are configured anywhere for this institution, allow
        // (backward compatible: route-level permissions remain authoritative).
        // Once an institution configures any field:* grant, users without matching grants fail closed.
        var institutionHasFieldGrants = await db.RoleAccessGrants.AsNoTracking()
            .AnyAsync(g => g.InstitutionId == user.InstitutionId
                && g.Permission.StartsWith("field:", StringComparison.Ordinal), cancellationToken);
        if (!institutionHasFieldGrants)
        {
            return true;
        }

        var codes = await (from membership in db.UserRoles.AsNoTracking()
                           join grant in db.RoleAccessGrants.AsNoTracking() on membership.RoleId equals grant.RoleId
                           where membership.UserId == userId
                               && grant.InstitutionId == user.InstitutionId
                               && grant.Permission.StartsWith("field:", StringComparison.Ordinal)
                           select grant.Permission)
            .Distinct()
            .ToListAsync(cancellationToken);

        if (codes.Count == 0)
        {
            return false;
        }

        var key = fieldKey.Trim().ToLowerInvariant();
        var act = action.Trim().ToLowerInvariant();
        foreach (var code in codes)
        {
            var parts = code.Split(':', 3);
            if (parts.Length != 3 || !string.Equals(parts[0], "field", StringComparison.Ordinal))
            {
                continue;
            }
            var codeField = parts[1].Trim().ToLowerInvariant();
            var codeAction = parts[2].Trim().ToLowerInvariant();
            var fieldMatch = codeField == "*" || codeField == key;
            var actionMatch = codeAction == "*" || codeAction == act;
            if (fieldMatch && actionMatch)
            {
                return true;
            }
        }

        return false;
    }

    public async Task<IReadOnlyList<string>> GetFieldPermissionsAsync(
        Guid userId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty) return [];
        var user = await db.Users.AsNoTracking()
            .Where(u => u.Id == userId && !u.IsDisabled)
            .Select(u => new { u.InstitutionId })
            .SingleOrDefaultAsync(cancellationToken);
        if (user is null || user.InstitutionId == Guid.Empty) return [];

        return await (from membership in db.UserRoles.AsNoTracking()
                      join grant in db.RoleAccessGrants.AsNoTracking() on membership.RoleId equals grant.RoleId
                      where membership.UserId == userId
                          && grant.InstitutionId == user.InstitutionId
                          && grant.Permission.StartsWith("field:", StringComparison.Ordinal)
                      select grant.Permission)
            .Distinct()
            .OrderBy(p => p)
            .ToListAsync(cancellationToken);
    }
}
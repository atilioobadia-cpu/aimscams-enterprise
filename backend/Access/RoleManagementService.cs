using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record RoleDetailView(
    Guid Id,
    string Name,
    string? DisplayName,
    string? Description,
    IReadOnlyList<string> Permissions);

public sealed record CreateRoleInput(
    string? Name,
    string? DisplayName,
    string? Description,
    IReadOnlyList<string>? Permissions);

public sealed class RoleManagementService(
    RoleManager<IdentityRole<Guid>> roles,
    EnterpriseDbContext db)
{
    private async Task<bool> IsVisibleToInstitutionAsync(
        Guid roleId, Guid institutionId, CancellationToken cancellationToken)
    {
        var hasOwnGrant = await db.RoleAccessGrants.AsNoTracking()
            .AnyAsync(g => g.RoleId == roleId && g.InstitutionId == institutionId, cancellationToken);
        if (hasOwnGrant) return true;

        var hasOwnUser = await (from ur in db.UserRoles.AsNoTracking()
                                join u in db.Users.AsNoTracking() on ur.UserId equals u.Id
                                where ur.RoleId == roleId && u.InstitutionId == institutionId
                                select ur.UserId)
            .AnyAsync(cancellationToken);
        if (hasOwnUser) return true;

        var hasOtherGrant = await db.RoleAccessGrants.AsNoTracking()
            .AnyAsync(g => g.RoleId == roleId && g.InstitutionId != institutionId, cancellationToken);
        var hasOtherUser = await (from ur in db.UserRoles.AsNoTracking()
                                  join u in db.Users.AsNoTracking() on ur.UserId equals u.Id
                                  where ur.RoleId == roleId && u.InstitutionId != institutionId
                                  select ur.UserId)
            .AnyAsync(cancellationToken);
        return !hasOtherGrant && !hasOtherUser;
    }

    public async Task<IReadOnlyList<string>> ListRoleNamesAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var list = await ListAsync(institutionId, cancellationToken);
        return list.Select(r => r.Name).ToList();
    }

    public async Task<IReadOnlyList<RoleDetailView>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var roleList = await roles.Roles.AsNoTracking().OrderBy(r => r.Name).ToListAsync(cancellationToken);

        var ownGrants = await db.RoleAccessGrants.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId)
            .Select(g => new { g.RoleId, g.Permission })
            .Distinct()
            .ToListAsync(cancellationToken);
        var ownGrantsByRole = ownGrants
            .GroupBy(g => g.RoleId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.Permission).ToList());

        var otherGrantRoleIds = (await db.RoleAccessGrants.AsNoTracking()
            .Where(g => g.InstitutionId != institutionId)
            .Select(g => g.RoleId)
            .Distinct()
            .ToListAsync(cancellationToken)).ToHashSet();

        var userRoleScopes = await (from ur in db.UserRoles.AsNoTracking()
                                    join u in db.Users.AsNoTracking() on ur.UserId equals u.Id
                                    select new { ur.RoleId, IsOwn = u.InstitutionId == institutionId })
            .Distinct()
            .ToListAsync(cancellationToken);
        var ownUserRoleIds = userRoleScopes.Where(x => x.IsOwn).Select(x => x.RoleId).ToHashSet();
        var otherUserRoleIds = userRoleScopes.Where(x => !x.IsOwn).Select(x => x.RoleId).ToHashSet();

        var result = new List<RoleDetailView>();
        foreach (var role in roleList)
        {
            var isVisible = ownGrantsByRole.ContainsKey(role.Id)
                || ownUserRoleIds.Contains(role.Id)
                || (!otherGrantRoleIds.Contains(role.Id) && !otherUserRoleIds.Contains(role.Id));
            if (!isVisible)
                continue;

            var permissions = ownGrantsByRole.GetValueOrDefault(role.Id) ?? [];
            result.Add(new RoleDetailView(role.Id, role.Name ?? "", role.Name, null, permissions));
        }
        return result;
    }

    public async Task<RoleDetailView?> GetByIdAsync(Guid institutionId, Guid roleId, CancellationToken cancellationToken)
    {
        var role = await roles.FindByIdAsync(roleId.ToString());
        if (role is null) return null;
        if (!await IsVisibleToInstitutionAsync(roleId, institutionId, cancellationToken))
            return null;

        var permissions = await db.RoleAccessGrants.AsNoTracking()
            .Where(g => g.RoleId == roleId && g.InstitutionId == institutionId)
            .Select(g => g.Permission)
            .Distinct()
            .ToListAsync(cancellationToken);
        return new RoleDetailView(role.Id, role.Name ?? "", role.Name, null, permissions);
    }

    public async Task<RoleDetailView> CreateAsync(Guid institutionId, CreateRoleInput input, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(input.Name))
            throw new ArgumentException("Role name is required.");

        var normalizedPermissions = PermissionCatalog.ValidateAndNormalize(input.Permissions);

        var name = input.Name.Trim();
        if (await roles.RoleExistsAsync(name))
            throw new InvalidOperationException("A role with this name already exists.");

        var role = new IdentityRole<Guid>(name);
        var result = await roles.CreateAsync(role);
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(e => e.Description)));

        if (normalizedPermissions.Count > 0)
        {
            foreach (var permission in normalizedPermissions)
            {
                db.RoleAccessGrants.Add(new RoleAccessGrant
                {
                    Id = Guid.NewGuid(),
                    RoleId = role.Id,
                    InstitutionId = institutionId,
                    InstitutionWide = true,
                    Permission = permission,
                });
            }
            await db.SaveChangesAsync(cancellationToken);
        }

        return new RoleDetailView(role.Id, role.Name ?? "", role.Name, null, normalizedPermissions);
    }

    public async Task UpdateAsync(Guid institutionId, Guid roleId, CreateRoleInput input, CancellationToken cancellationToken)
    {
        var role = await roles.FindByIdAsync(roleId.ToString());
        if (role is null || !await IsVisibleToInstitutionAsync(roleId, institutionId, cancellationToken))
            throw new InvalidOperationException("Role not found.");

        if (input.Permissions is not null)
        {
            var normalizedPermissions = PermissionCatalog.ValidateAndNormalize(input.Permissions);

            var existing = await db.RoleAccessGrants
                .Where(g => g.RoleId == roleId && g.InstitutionId == institutionId)
                .ToListAsync(cancellationToken);
            db.RoleAccessGrants.RemoveRange(existing);

            foreach (var permission in normalizedPermissions)
            {
                db.RoleAccessGrants.Add(new RoleAccessGrant
                {
                    Id = Guid.NewGuid(),
                    RoleId = roleId,
                    InstitutionId = institutionId,
                    InstitutionWide = true,
                    Permission = permission,
                });
            }
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task DeleteAsync(Guid institutionId, Guid roleId, CancellationToken cancellationToken)
    {
        var role = await roles.FindByIdAsync(roleId.ToString());
        if (role is null || !await IsVisibleToInstitutionAsync(roleId, institutionId, cancellationToken))
            throw new InvalidOperationException("Role not found.");

        // Check if any users in this institution are assigned.
        var hasInstitutionUsers = await (from ur in db.UserRoles.AsNoTracking()
                                         join u in db.Users.AsNoTracking() on ur.UserId equals u.Id
                                         where ur.RoleId == roleId && u.InstitutionId == institutionId
                                         select ur.UserId)
            .AnyAsync(cancellationToken);
        if (hasInstitutionUsers)
            throw new InvalidOperationException("Cannot delete a role that is assigned to users.");

        var grants = await db.RoleAccessGrants
            .Where(g => g.RoleId == roleId && g.InstitutionId == institutionId)
            .ToListAsync(cancellationToken);
        db.RoleAccessGrants.RemoveRange(grants);
        await db.SaveChangesAsync(cancellationToken);

        // Preserve the global IdentityRole record if another institution still references it.
        var hasOtherInstitutionUsers = await (from ur in db.UserRoles.AsNoTracking()
                                              join u in db.Users.AsNoTracking() on ur.UserId equals u.Id
                                              where ur.RoleId == roleId && u.InstitutionId != institutionId
                                              select ur.UserId)
            .AnyAsync(cancellationToken);
        var hasOtherInstitutionGrants = await db.RoleAccessGrants.AsNoTracking()
            .AnyAsync(g => g.RoleId == roleId && g.InstitutionId != institutionId, cancellationToken);
        if (hasOtherInstitutionUsers || hasOtherInstitutionGrants)
            return;

        var result = await roles.DeleteAsync(role);
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(e => e.Description)));
    }
}

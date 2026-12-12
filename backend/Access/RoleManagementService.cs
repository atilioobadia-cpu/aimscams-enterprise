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
    public async Task<IReadOnlyList<RoleDetailView>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var roleList = await roles.Roles.OrderBy(r => r.Name).ToListAsync(cancellationToken);
        var result = new List<RoleDetailView>();
        foreach (var role in roleList)
        {
            var permissions = await db.RoleAccessGrants.AsNoTracking()
                .Where(g => g.RoleId == role.Id && g.InstitutionId == institutionId)
                .Select(g => g.Permission)
                .Distinct()
                .ToListAsync(cancellationToken);
            result.Add(new RoleDetailView(role.Id, role.Name ?? "", role.Name, null, permissions));
        }
        return result;
    }

    public async Task<RoleDetailView?> GetByIdAsync(Guid institutionId, Guid roleId, CancellationToken cancellationToken)
    {
        var role = await roles.FindByIdAsync(roleId.ToString());
        if (role is null) return null;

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

        var name = input.Name.Trim();
        if (await roles.RoleExistsAsync(name))
            throw new InvalidOperationException("A role with this name already exists.");

        var role = new IdentityRole<Guid>(name);
        var result = await roles.CreateAsync(role);
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(e => e.Description)));

        if (input.Permissions is not null)
        {
            foreach (var permission in input.Permissions)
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

        return new RoleDetailView(role.Id, role.Name ?? "", role.Name, null, input.Permissions?.ToList() ?? []);
    }

    public async Task UpdateAsync(Guid institutionId, Guid roleId, CreateRoleInput input, CancellationToken cancellationToken)
    {
        var role = await roles.FindByIdAsync(roleId.ToString());
        if (role is null) throw new InvalidOperationException("Role not found.");

        if (input.Permissions is not null)
        {
            var existing = await db.RoleAccessGrants
                .Where(g => g.RoleId == roleId && g.InstitutionId == institutionId)
                .ToListAsync(cancellationToken);
            db.RoleAccessGrants.RemoveRange(existing);

            foreach (var permission in input.Permissions)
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
        if (role is null) throw new InvalidOperationException("Role not found.");

        // Check if any users are assigned
        var hasUsers = await db.UserRoles.AnyAsync(ur => ur.RoleId == roleId, cancellationToken);
        if (hasUsers)
            throw new InvalidOperationException("Cannot delete a role that is assigned to users.");

        var grants = await db.RoleAccessGrants
            .Where(g => g.RoleId == roleId && g.InstitutionId == institutionId)
            .ToListAsync(cancellationToken);
        db.RoleAccessGrants.RemoveRange(grants);
        await db.SaveChangesAsync(cancellationToken);

        var result = await roles.DeleteAsync(role);
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(e => e.Description)));
    }
}

using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record UserManagementView(
    Guid Id,
    string Email,
    string? FullName,
    string? CountryCode,
    string? PhoneNumber,
    bool IsActive,
    IReadOnlyList<string> RoleNames);

public sealed record CreateUserInput(
    string? FirstName,
    string? MiddleName,
    string? Surname,
    string? Email,
    string? CountryCode,
    string? PhoneNumber,
    IReadOnlyList<string>? RoleNames,
    bool? HasWBAAccess,
    bool? IsTeller);

public sealed class UserManagementService(
    UserManager<StaffUser> users,
    RoleManager<IdentityRole<Guid>> roles,
    EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<UserManagementView>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var staffUsers = await db.Users
            .AsNoTracking()
            .Where(u => u.InstitutionId == institutionId)
            .OrderBy(u => u.Email)
            .ToListAsync(cancellationToken);

        var result = new List<UserManagementView>();
        foreach (var user in staffUsers)
        {
            var userRoles = await users.GetRolesAsync(user);
            result.Add(new UserManagementView(
                user.Id,
                user.Email ?? "",
                user.FullName,
                user.CountryCode,
                user.PhoneNumber,
                !user.IsDisabled,
                userRoles.ToList()));
        }
        return result;
    }

    public async Task<UserManagementView?> CreateAsync(Guid institutionId, CreateUserInput input, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(input.Email))
            throw new ArgumentException("Email is required.");

        var email = input.Email.Trim();
        var existing = await users.FindByEmailAsync(email);
        if (existing is not null)
            throw new InvalidOperationException("A user with this email already exists.");

        var fullName = string.Join(" ", new[] { input.FirstName, input.MiddleName, input.Surname }
            .Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()));

        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = string.IsNullOrWhiteSpace(fullName) ? null : fullName,
            CountryCode = input.CountryCode?.Trim(),
            PhoneNumber = input.PhoneNumber?.Trim(),
            PhoneNumberDisplay = string.IsNullOrWhiteSpace(input.CountryCode) ? input.PhoneNumber?.Trim() : $"{input.CountryCode} {input.PhoneNumber?.Trim()}",
            HasWBAAccess = input.HasWBAAccess ?? false,
            IsTeller = input.IsTeller ?? false,
            LockoutEnabled = true,
        };

        var createResult = await users.CreateAsync(user, "ChangeMe123!");
        if (!createResult.Succeeded)
            throw new InvalidOperationException(string.Join(" ", createResult.Errors.Select(e => e.Description)));

        if (input.RoleNames is not null)
        {
            foreach (var roleName in input.RoleNames)
            {
                if (await roles.RoleExistsAsync(roleName))
                    await users.AddToRoleAsync(user, roleName);
            }
        }

        var userRoles = await users.GetRolesAsync(user);
        return new UserManagementView(user.Id, user.Email ?? "", user.FullName, user.CountryCode, user.PhoneNumber, !user.IsDisabled, userRoles.ToList());
    }
}
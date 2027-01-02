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
    bool EmailConfirmed,
    IReadOnlyList<string> RoleNames,
    string? AvatarUrl = null);

public sealed class UserManagementService(
    UserManager<StaffUser> users,
    EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<UserManagementView>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var staffUsers = await db.Users
            .AsNoTracking()
            .Where(u => u.InstitutionId == institutionId)
            .OrderBy(u => u.Email)
            .ToListAsync(cancellationToken);

        var avatarTimestamps = await db.StaffUserAvatars
            .AsNoTracking()
            .Where(a => a.InstitutionId == institutionId)
            .Select(a => new { a.UserId, a.UpdatedAtUtc })
            .ToDictionaryAsync(a => a.UserId, a => a.UpdatedAtUtc, cancellationToken);

        var userIds = staffUsers.Select(u => u.Id).ToArray();
        var userRoleRows = userIds.Length == 0
            ? []
            : await (from ur in db.UserRoles.AsNoTracking()
                     join r in db.Roles.AsNoTracking() on ur.RoleId equals r.Id
                     where userIds.Contains(ur.UserId) && r.Name != null
                     select new { ur.UserId, RoleName = r.Name! })
                .ToListAsync(cancellationToken);
        var rolesByUser = userRoleRows
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<string>)g.Select(x => x.RoleName).OrderBy(n => n).ToList());

        var result = new List<UserManagementView>(staffUsers.Count);
        foreach (var user in staffUsers)
        {
            var userRoles = rolesByUser.GetValueOrDefault(user.Id) ?? [];
            var avatarUrl = avatarTimestamps.TryGetValue(user.Id, out var updatedAt)
                ? $"/api/settings/users/{user.Id}/avatar?v={updatedAt.ToUnixTimeMilliseconds()}"
                : null;
            result.Add(new UserManagementView(
                user.Id,
                user.Email ?? "",
                user.FullName,
                user.CountryCode,
                user.PhoneNumber,
                !user.IsDisabled,
                user.EmailConfirmed,
                userRoles,
                avatarUrl));
        }
        return result;
    }

    public async Task<UserDetailView?> GetByIdAsync(Guid institutionId, Guid userId, CancellationToken cancellationToken)
    {
        var user = await db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId && u.InstitutionId == institutionId, cancellationToken);
        if (user is null) return null;

        var userRoles = await users.GetRolesAsync(user);
        var branchIds = await db.UserBranchAccesses.AsNoTracking()
            .Where(b => b.UserId == userId)
            .Select(b => b.BranchId)
            .ToListAsync(cancellationToken);

        TellerInfoView? tellerView = null;
        if (user.IsTeller)
        {
            var teller = await db.TellerInfos.AsNoTracking()
                .FirstOrDefaultAsync(t => t.UserId == userId, cancellationToken);
            if (teller is not null)
            {
                tellerView = new TellerInfoView(
                    teller.BranchId,
                    teller.TellerName,
                    teller.GeneralLedgerId,
                    teller.ReserveLedgerId,
                    teller.OverageLedgerId,
                    teller.ShortageLedgerId,
                    teller.PostPrincipalInterestPenaltySeparately,
                    teller.AllowInterBranchAccountsLookup,
                    teller.AllowInterBranchTransactions,
                    teller.TransactionModes,
                    teller.OpeningHoursPosting,
                    teller.BackdatedRestriction,
                    teller.BackdatedAllowedDays,
                    teller.ClientTransactionPermissions,
                    teller.GeneralLedgerTransactionPermissions);
            }
        }

        var avatarUpdatedAt = await db.StaffUserAvatars
            .AsNoTracking()
            .Where(a => a.UserId == userId && a.InstitutionId == institutionId)
            .Select(a => (DateTimeOffset?)a.UpdatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);
        var avatarUrl = avatarUpdatedAt is { } ts
            ? $"/api/settings/users/{user.Id}/avatar?v={ts.ToUnixTimeMilliseconds()}"
            : null;

        var nameParts = (user.FullName ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return new UserDetailView(
            user.Id,
            user.Email ?? "",
            user.FullName,
            nameParts.Length > 0 ? nameParts[0] : null,
            nameParts.Length > 2 ? string.Join(" ", nameParts[1..^1]) : null,
            nameParts.Length > 1 ? nameParts[^1] : null,
            user.CountryCode,
            user.PhoneNumber,
            !user.IsDisabled,
            userRoles.ToList(),
            branchIds,
            user.HasWBAAccess,
            user.IsTeller,
            tellerView,
            avatarUrl);
    }

    public async Task UpdateAsync(Guid institutionId, Guid userId, CreateUserInput input, CancellationToken cancellationToken)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId && u.InstitutionId == institutionId, cancellationToken);
        if (user is null) throw new InvalidOperationException("User not found.");

        var fullName = string.Join(" ", new[] { input.FirstName, input.MiddleName, input.Surname }
            .Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!.Trim()));
        user.FullName = string.IsNullOrWhiteSpace(fullName) ? null : fullName;
        user.CountryCode = input.CountryCode?.Trim();
        user.PhoneNumber = input.PhoneNumber?.Trim();
        user.PhoneNumberDisplay = string.IsNullOrWhiteSpace(input.CountryCode) ? input.PhoneNumber?.Trim() : $"{input.CountryCode!} {input.PhoneNumber?.Trim()}";
        user.HasWBAAccess = input.HasWBAAccess ?? false;
        user.IsTeller = input.IsTeller ?? false;
        user.IsDisabled = !(input.IsActive ?? true);

        var currentRoles = await users.GetRolesAsync(user);
        foreach (var r in currentRoles)
        {
            await users.RemoveFromRoleAsync(user, r);
        }
        if (input.RoleNames is not null)
        {
            foreach (var roleName in input.RoleNames)
            {
                if (await db.Roles.AnyAsync(r => r.Name == roleName, cancellationToken))
                {
                    await users.AddToRoleAsync(user, roleName);
                }
            }
        }

        if (input.BranchIds is not null)
        {
            var branchIds = input.BranchIds.Where(id => id != Guid.Empty).Distinct().ToList();
            if (branchIds.Count > 0)
            {
                var hasForeignBranch = await db.Branches.AsNoTracking()
                    .AnyAsync(b => branchIds.Contains(b.Id) && b.InstitutionId != institutionId, cancellationToken);
                if (hasForeignBranch)
                {
                    throw new ArgumentException("One or more selected branches do not belong to this institution.");
                }
            }

            var existingBranches = await db.UserBranchAccesses.Where(b => b.UserId == userId).ToListAsync(cancellationToken);
            db.UserBranchAccesses.RemoveRange(existingBranches);
            user.HasAccessToAllBranches = branchIds.Count == 0;
            foreach (var branchId in branchIds)
            {
                db.UserBranchAccesses.Add(new UserBranchAccess
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    InstitutionId = institutionId,
                    BranchId = branchId,
                });
            }
        }

        var existingTeller = await db.TellerInfos.FirstOrDefaultAsync(t => t.UserId == userId, cancellationToken);
        if (existingTeller is not null) db.TellerInfos.Remove(existingTeller);
        if (input.IsTeller == true && input.TellerInfo is not null)
        {
            var t = input.TellerInfo;
            db.TellerInfos.Add(new TellerInfo
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                InstitutionId = institutionId,
                BranchId = t.BranchId,
                TellerName = t.TellerName,
                GeneralLedgerId = t.GeneralLedgerId,
                ReserveLedgerId = t.ReserveLedgerId,
                OverageLedgerId = t.OverageLedgerId,
                ShortageLedgerId = t.ShortageLedgerId,
                PostPrincipalInterestPenaltySeparately = t.PostPrincipalInterestPenaltySeparately,
                AllowInterBranchAccountsLookup = t.AllowInterBranchAccountsLookup,
                AllowInterBranchTransactions = t.AllowInterBranchTransactions,
                TransactionModesJson = System.Text.Json.JsonSerializer.Serialize(t.TransactionModes),
                OpeningHoursPosting = t.OpeningHoursPosting,
                BackdatedRestriction = t.BackdatedRestriction,
                BackdatedAllowedDays = t.BackdatedAllowedDays,
                ClientTransactionPermissionsJson = System.Text.Json.JsonSerializer.Serialize(t.ClientTransactionPermissions),
                GeneralLedgerTransactionPermissionsJson = System.Text.Json.JsonSerializer.Serialize(t.GeneralLedgerTransactionPermissions),
            });
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}

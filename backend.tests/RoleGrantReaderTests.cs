using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class RoleGrantReaderTests
{
    [Fact]
    public async Task Combines_roles_only_within_users_institution_and_matching_permission()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var branchA = Guid.NewGuid();
        var branchB = Guid.NewGuid();
        var roleA = Guid.NewGuid();
        var roleB = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, UserName = "synthetic", NormalizedUserName = "SYNTHETIC" });
        db.UserRoles.AddRange(
            new IdentityUserRole<Guid> { UserId = userId, RoleId = roleA },
            new IdentityUserRole<Guid> { UserId = userId, RoleId = roleB });
        db.RoleAccessGrants.AddRange(
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleA, InstitutionId = institution, BranchId = branchA, Permission = "dashboard.view" },
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleB, InstitutionId = institution, BranchId = branchB, Permission = "dashboard.view" },
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleA, InstitutionId = otherInstitution, InstitutionWide = true, Permission = "dashboard.view" },
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleA, InstitutionId = institution, InstitutionWide = true, Permission = "client.edit" });
        await db.SaveChangesAsync();

        var grants = await new RoleGrantReader(db).GetGrantsAsync(userId, "dashboard.view", CancellationToken.None);

        Assert.Equal(2, grants.Count);
        Assert.True(BranchAccess.IsAllowed(grants, institution, branchA, "dashboard.view"));
        Assert.True(BranchAccess.IsAllowed(grants, institution, branchB, "dashboard.view"));
        Assert.False(BranchAccess.IsAllowed(grants, otherInstitution, branchA, "dashboard.view"));
        Assert.False(BranchAccess.IsAllowed(grants, institution, Guid.NewGuid(), "dashboard.view"));
    }

    [Fact]
    public async Task Disabled_or_unknown_users_receive_no_grants()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = Guid.NewGuid(), IsDisabled = true, UserName = "disabled", NormalizedUserName = "DISABLED" });
        await db.SaveChangesAsync();
        var reader = new RoleGrantReader(db);

        Assert.Empty(await reader.GetGrantsAsync(userId, "dashboard.view", CancellationToken.None));
        Assert.Empty(await reader.GetGrantsAsync(Guid.NewGuid(), "dashboard.view", CancellationToken.None));
        Assert.Empty(await reader.GetGrantsAsync(userId, "", CancellationToken.None));
    }

    [Fact]
    public async Task Lists_distinct_permission_codes_only_within_the_users_institution()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var role = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, UserName = "synthetic", NormalizedUserName = "SYNTHETIC" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
        db.RoleAccessGrants.AddRange(
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "clients.view" },
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, BranchId = branch, Permission = "loans.view" },
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "clients.view" },
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = otherInstitution, InstitutionWide = true, Permission = "settings.branch.view" });
        await db.SaveChangesAsync();

        var permissions = await new RoleGrantReader(db).GetPermissionCodesAsync(userId, CancellationToken.None);

        Assert.Equal(["clients.view", "loans.view"], permissions);
    }
}

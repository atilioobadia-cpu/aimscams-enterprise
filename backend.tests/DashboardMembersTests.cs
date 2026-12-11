using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Reporting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class DashboardMembersTests
{
    [Fact]
    public async Task Reports_only_clients_in_the_granted_institution_and_branch()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "SYNTHETIC" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleId, InstitutionId = institution, BranchId = branch, Permission = "dashboard.members.view" });
        db.Clients.AddRange(
            new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, Status = "ACTIVE", FullName = "Synthetic one", ReferenceNo = "1" },
            new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, Status = "INACTIVE", FullName = "Synthetic two", ReferenceNo = "2" },
            new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = Guid.NewGuid(), Status = "ACTIVE", FullName = "Synthetic other branch", ReferenceNo = "3" },
            new Client { Id = Guid.NewGuid(), InstitutionId = Guid.NewGuid(), BranchId = branch, Status = "ACTIVE", FullName = "Synthetic other institution", ReferenceNo = "4" });
        await db.SaveChangesAsync();

        var result = await new DashboardMembers(db, new RoleGrantReader(db)).ReadAsync(userId, CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(2, result.TotalMembers);
        Assert.Equal(1, result.ActiveMembers);
    }

    [Fact]
    public async Task Empty_scope_is_zero_but_missing_grant_is_denied()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "EMPTY" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleId, InstitutionId = institution, InstitutionWide = true, Permission = "dashboard.members.view" });
        await db.SaveChangesAsync();
        var reporting = new DashboardMembers(db, new RoleGrantReader(db));

        var empty = await reporting.ReadAsync(userId, CancellationToken.None);
        Assert.NotNull(empty);
        Assert.Equal(0, empty.TotalMembers);
        Assert.Null(await reporting.ReadAsync(Guid.NewGuid(), CancellationToken.None));
    }
}

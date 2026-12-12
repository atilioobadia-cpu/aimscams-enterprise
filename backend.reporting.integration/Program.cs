using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Reporting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

if (Environment.GetEnvironmentVariable("GITHUB_ACTIONS") != "true" ||
    Environment.GetEnvironmentVariable("CI") != "true")
{
    throw new InvalidOperationException("Reporting integration is restricted to the disposable GitHub Actions database.");
}

var connectionString = Environment.GetEnvironmentVariable("CAMS_TEST_ADMIN")
    ?? throw new InvalidOperationException("CAMS_TEST_ADMIN is required.");
var connection = new NpgsqlConnectionStringBuilder(connectionString);
if (connection.Database != "aimscams_enterprise_test" ||
    (connection.Host != "127.0.0.1" && connection.Host != "localhost"))
{
    throw new InvalidOperationException("Reporting integration requires the local enterprise test database.");
}

var schema = "reporting_check_" + Guid.NewGuid().ToString("N");
await using (var administrator = new NpgsqlConnection(connectionString))
{
    await administrator.OpenAsync();
    await using var createSchema = administrator.CreateCommand();
    createSchema.CommandText = $"CREATE SCHEMA \"{schema}\"";
    await createSchema.ExecuteNonQueryAsync();
}
connection.SearchPath = schema;
var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
    .UseNpgsql(connection.ConnectionString).Options;
await using var db = new EnterpriseDbContext(options);
await db.Database.MigrateAsync();

var institution = Guid.NewGuid();
var branchA = Guid.NewGuid();
var branchB = Guid.NewGuid();
var userId = Guid.NewGuid();
var roleId = Guid.NewGuid();
db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, UserName = "synthetic", NormalizedUserName = "SYNTHETIC" });
db.Roles.Add(new IdentityRole<Guid> { Id = roleId, Name = "synthetic", NormalizedName = "SYNTHETIC" });
db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
await db.SaveChangesAsync();
var report = new DashboardMembers(db, new RoleGrantReader(db));
if (await report.ReadAsync(userId, CancellationToken.None) is not null)
{
    throw new InvalidOperationException("An ungranted user received dashboard data.");
}

db.RoleAccessGrants.Add(new RoleAccessGrant
{
    Id = Guid.NewGuid(),
    RoleId = roleId,
    InstitutionId = institution,
    BranchId = branchA,
    Permission = "dashboard.members.view"
});
await db.SaveChangesAsync();
var empty = await report.ReadAsync(userId, CancellationToken.None);
if (empty is null || empty.TotalMembers != 0 || empty.ActiveMembers != 0)
{
    throw new InvalidOperationException("An authorized empty scope did not return zero totals.");
}

db.Clients.AddRange(
    new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branchA, FullName = "Synthetic one", ReferenceNo = "one", Status = "ACTIVE" },
    new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branchB, FullName = "Synthetic two", ReferenceNo = "two", Status = "INACTIVE" },
    new Client { Id = Guid.NewGuid(), InstitutionId = Guid.NewGuid(), BranchId = branchA, FullName = "Synthetic three", ReferenceNo = "three", Status = "ACTIVE" });
await db.SaveChangesAsync();
var scoped = await report.ReadAsync(userId, CancellationToken.None);
if (scoped is null || scoped.TotalMembers != 1 || scoped.ActiveMembers != 1)
{
    throw new InvalidOperationException("Member totals did not respect the branch and institution scope.");
}

db.RoleAccessGrants.Add(new RoleAccessGrant
{
    Id = Guid.NewGuid(),
    RoleId = roleId,
    InstitutionId = institution,
    BranchId = branchB,
    Permission = "dashboard.members.view"
});
await db.SaveChangesAsync();
var combined = await report.ReadAsync(userId, CancellationToken.None);
if (combined is null || combined.TotalMembers != 2 || combined.ActiveMembers != 1)
{
    throw new InvalidOperationException("Member totals did not include the second granted branch correctly.");
}

Console.WriteLine("PostgreSQL member reporting verified with isolated synthetic records.");

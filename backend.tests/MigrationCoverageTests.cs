using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Aimscams.Enterprise.Api.Tests;

public class MigrationCoverageTests
{
    [Fact]
    public void Fresh_database_migration_script_creates_audit_and_client_tables()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=synthetic;Username=synthetic;Password=synthetic")
            .Options;
        using var db = new EnterpriseDbContext(options);

        var script = db.GetService<IMigrator>().GenerateScript();

        Assert.Contains("CREATE TABLE \"AuditEvents\"", script);
        Assert.Contains("CREATE TABLE \"Clients\"", script);
        Assert.Contains("CREATE TABLE \"RoleAccessGrants\"", script);
        Assert.True(script.IndexOf("CREATE TABLE \"AuditEvents\"", StringComparison.Ordinal)
            < script.IndexOf("CREATE TABLE \"Clients\"", StringComparison.Ordinal));
    }
}

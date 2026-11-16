using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Aimscams.Enterprise.Api.Tests;

public class MigrationCoverageTests
{
    [Fact]
    public void Fresh_database_migration_script_includes_auth_security_and_business_tables()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=synthetic;Username=synthetic;Password=synthetic")
            .Options;
        using var db = new EnterpriseDbContext(options);

        var migrations = db.Database.GetMigrations().ToArray();
        var script = db.GetService<IMigrator>().GenerateScript();

        Assert.Contains("20261116151357_AuthSecuritySessions", migrations);
        Assert.Contains("ALTER TABLE \"EmailChallenges\" ADD \"CreatedAt\"", script);
        Assert.Contains("CREATE TABLE \"AccountSecurityStates\"", script);
        Assert.Contains("CREATE TABLE \"PasswordResetGrants\"", script);
        Assert.Contains("CREATE TABLE \"StaffSessions\"", script);
        Assert.Contains("CREATE TABLE \"AuditEvents\"", script);
        Assert.Contains("CREATE TABLE \"Clients\"", script);
        Assert.Contains("CREATE TABLE \"RoleAccessGrants\"", script);
        Assert.True(script.IndexOf("CREATE TABLE \"AuditEvents\"", StringComparison.Ordinal)
            < script.IndexOf("CREATE TABLE \"Clients\"", StringComparison.Ordinal));
    }
}
using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Reporting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var isGitHubActions = Environment.GetEnvironmentVariable("GITHUB_ACTIONS") == "true";
var allowIsolatedCiTarget = isGitHubActions &&
    Environment.GetEnvironmentVariable("CAMS_DASHBOARD_DEFAULTS_CI") == "1";
if ((Environment.GetEnvironmentVariable("CI") == "true" || isGitHubActions) && !allowIsolatedCiTarget)
{
    throw new InvalidOperationException("CI execution requires the explicit isolated database opt-in.");
}

var connectionString = Environment.GetEnvironmentVariable("CAMS_DASHBOARD_DEFAULTS_TEST_DB")
    ?? throw new InvalidOperationException("CAMS_DASHBOARD_DEFAULTS_TEST_DB is required.");
var administrator = new NpgsqlConnectionStringBuilder(connectionString);
var isLocalDisposableDatabase = (administrator.Host == "127.0.0.1" || administrator.Host == "localhost") &&
    administrator.Port == 55441 && administrator.Database == "aimscams_enterprise_dev" &&
    administrator.Username == "postgres";
var isIsolatedGitHubActionsDatabase = allowIsolatedCiTarget &&
    (administrator.Host == "127.0.0.1" || administrator.Host == "localhost") &&
    administrator.Port == 5432 && administrator.Database == "aimscams_enterprise_test" &&
    administrator.Username == "postgres";
if (!isLocalDisposableDatabase && !isIsolatedGitHubActionsDatabase)
{
    throw new InvalidOperationException("Only the local disposable development database or explicitly opted-in GitHub Actions test database is accepted.");
}

var schema = "dashboard_defaults_check_" + Guid.NewGuid().ToString("N");
await using (var connection = new NpgsqlConnection(administrator.ConnectionString))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"CREATE SCHEMA \"{schema}\"";
    await command.ExecuteNonQueryAsync();
}

try
{
    administrator.SearchPath = schema;
    var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
        .UseNpgsql(administrator.ConnectionString)
        .ConfigureWarnings(warnings => warnings.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning))
        .Options;
    await using var db = new EnterpriseDbContext(options);
    await db.Database.MigrateAsync();

    var userId = Guid.NewGuid();
    var roleId = Guid.NewGuid();
    var institutionId = Guid.NewGuid();
    var grantedBranch = Guid.NewGuid();
    var otherBranch = Guid.NewGuid();
    db.Users.Add(new StaffUser
    {
        Id = userId,
        InstitutionId = institutionId,
        UserName = "dashboard-defaults-integration",
        NormalizedUserName = "DASHBOARD-DEFAULTS-INTEGRATION",
    });
    db.Roles.Add(new IdentityRole<Guid> { Id = roleId, Name = "dashboard-defaults-integration", NormalizedName = "DASHBOARD-DEFAULTS-INTEGRATION" });
    db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
    db.RoleAccessGrants.Add(new RoleAccessGrant
    {
        Id = Guid.NewGuid(),
        RoleId = roleId,
        InstitutionId = institutionId,
        BranchId = grantedBranch,
        Permission = "dashboard.members.view",
    });

    var visibleClient = new Client
    {
        Id = Guid.NewGuid(),
        InstitutionId = institutionId,
        BranchId = grantedBranch,
        FullName = "Synthetic dashboard member",
        ReferenceNo = "DASH-DEFAULTS-1",
        Status = "ACTIVE",
    };
    var hiddenClient = new Client
    {
        Id = Guid.NewGuid(),
        InstitutionId = institutionId,
        BranchId = otherBranch,
        FullName = "Out of branch synthetic member",
        ReferenceNo = "DASH-DEFAULTS-2",
        Status = "ACTIVE",
    };
    db.Clients.AddRange(visibleClient, hiddenClient);
    db.LoanAccounts.AddRange(
        NewAccount(institutionId, visibleClient.Id, "PG-B-1", "Business", "Disbursed", 91),
        NewAccount(institutionId, visibleClient.Id, "PG-B-2", "Business", "Defaulted", 91),
        NewAccount(institutionId, visibleClient.Id, "PG-B-3", "Business", "Active", 0),
        NewAccount(institutionId, visibleClient.Id, "PG-E-1", "Emergency", "Written Off", 0),
        NewAccount(institutionId, visibleClient.Id, "PG-E-2", "Emergency", "Active", 90),
        NewAccount(institutionId, visibleClient.Id, "PG-S-1", "Staff", "NPL", 0),
        NewAccount(institutionId, hiddenClient.Id, "PG-HIDDEN", "Hidden", "Defaulted", 0));
    await db.SaveChangesAsync();

    var report = await new DashboardReports(db, new RoleGrantReader(db)).ReadAsync(userId, CancellationToken.None);
    if (report is null) throw new InvalidOperationException("The persisted, branch-scoped report was not authorized.");

    var chart = report.Charts["defaultsByLoanProduct"];
    if (chart.State != "ready" || !chart.Labels.SequenceEqual(["Business", "Emergency", "Staff"]) ||
        !chart.Series.Single().Values.SequenceEqual(["2", "1", "1"]))
    {
        throw new InvalidOperationException("Persisted default chart products or counts did not match the synthetic records.");
    }

    var table = report.Tables["loanProductInsights"];
    if (table.State != "ready" || table.Rows[^1][1] != "6" || table.Rows[^1][2] != "4")
    {
        throw new InvalidOperationException("Persisted product insight totals did not reconcile to the six in-scope accounts and four defaults.");
    }

    var chartTotal = chart.Series.Single().Values.Sum(long.Parse);
    if (chartTotal.ToString(System.Globalization.CultureInfo.InvariantCulture) != table.Rows[^1][2])
    {
        throw new InvalidOperationException("Persisted chart and product table default totals did not reconcile.");
    }

    Console.WriteLine("PostgreSQL dashboard defaults verified: 6 in-scope accounts, 4 defaults; chart and table totals reconcile; other-branch account excluded.");
}
finally
{
    await using var connection = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(connectionString).ConnectionString);
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"DROP SCHEMA IF EXISTS \"{schema}\" CASCADE";
    await command.ExecuteNonQueryAsync();
}

static LoanAccount NewAccount(Guid institutionId, Guid clientId, string number, string product, string status, int overdueDays) =>
    new()
    {
        Id = Guid.NewGuid(),
        InstitutionId = institutionId,
        ClientId = clientId,
        AccountNumber = number,
        ProductName = product,
        Status = status,
        OverdueDays = overdueDays,
        Tenure = 6,
    };

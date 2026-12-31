using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Diagnostics;
using System.Security.Cryptography;

if (Environment.GetEnvironmentVariable("GITHUB_ACTIONS") != "true" ||
    Environment.GetEnvironmentVariable("CI") != "true")
{
    throw new InvalidOperationException(
        "This destructive integration test is authorized only in disposable GitHub Actions databases.");
}

var admin = Environment.GetEnvironmentVariable("CAMS_TEST_ADMIN")
    ?? throw new InvalidOperationException("CAMS_TEST_ADMIN is required.");
var restricted = Environment.GetEnvironmentVariable("CAMS_TEST_RESTRICTED")
    ?? throw new InvalidOperationException("CAMS_TEST_RESTRICTED is required.");
var adminConnection = new NpgsqlConnectionStringBuilder(admin);
var restrictedConnection = new NpgsqlConnectionStringBuilder(restricted);
foreach (var connection in new[] { adminConnection, restrictedConnection })
{
    if (connection.Database != "aimscams_enterprise_test" ||
        (connection.Host != "localhost" && connection.Host != "127.0.0.1"))
    {
        throw new InvalidOperationException("Integration tests require the local enterprise test database.");
    }
}
if (adminConnection.Port != restrictedConnection.Port)
{
    throw new InvalidOperationException("Test connections must target the same server.");
}

var schema = "bootstrap_check_" + Guid.NewGuid().ToString("N");
var operatorRole = "bootstrap_test_" + Guid.NewGuid().ToString("N");
var operatorPassword = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"CREATE SCHEMA \"{schema}\"";
    await command.ExecuteNonQueryAsync();
}

ServiceProvider CreateServices(NpgsqlConnectionStringBuilder connection)
{
    var scopedConnection = new NpgsqlConnectionStringBuilder(connection.ConnectionString) { SearchPath = schema };
    var services = new ServiceCollection();
    services.AddLogging();
    services.AddDbContext<EnterpriseDbContext>(options => options.UseNpgsql(scopedConnection.ConnectionString));
    services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>()
        .AddEntityFrameworkStores<EnterpriseDbContext>();
    services.AddScoped<FirstAdministrator>();
    return services.BuildServiceProvider();
}

await using var privileged = CreateServices(adminConnection);
await using var unprivileged = CreateServices(restrictedConnection);
var operatorConnection = new NpgsqlConnectionStringBuilder(adminConnection.ConnectionString)
{
    Username = operatorRole,
    Password = operatorPassword
};
await using var authorizedOperator = CreateServices(operatorConnection);
async Task Provision(ServiceProvider services, string email, string password)
{
    await using var scope = services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<FirstAdministrator>().CreateAsync(
        Guid.Parse("a1577ad5-f4a9-4a78-9227-74c744b9b973"), email, password);
}

await using (var scope = privileged.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>().Database.MigrateAsync();
}
await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"""
        CREATE ROLE "{operatorRole}" LOGIN PASSWORD '{operatorPassword}';
        GRANT aimscams_bootstrap_operator TO "{operatorRole}";
        GRANT CONNECT ON DATABASE aimscams_enterprise_test TO "{operatorRole}";
        GRANT USAGE ON SCHEMA "{schema}" TO "{operatorRole}";
        GRANT SELECT, INSERT ON "{schema}"."AspNetUsers", "{schema}"."AspNetRoles",
            "{schema}"."AspNetUserRoles", "{schema}"."BootstrapRecords",
            "{schema}"."RoleAccessGrants" TO "{operatorRole}";
        GRANT UPDATE ON "{schema}"."AspNetUsers" TO "{operatorRole}";
        """;
    await command.ExecuteNonQueryAsync();
}

var interactiveSchema = "bootstrap_interactive_" + Guid.NewGuid().ToString("N");
await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"CREATE SCHEMA \"{interactiveSchema}\"";
    await command.ExecuteNonQueryAsync();
}
var interactiveAdminConnection = new NpgsqlConnectionStringBuilder(admin) { SearchPath = interactiveSchema };
var interactiveOptions = new DbContextOptionsBuilder<EnterpriseDbContext>()
    .UseNpgsql(interactiveAdminConnection.ConnectionString).Options;
await using (var db = new EnterpriseDbContext(interactiveOptions))
{
    await db.Database.MigrateAsync();
}
await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"""
        GRANT USAGE ON SCHEMA "{interactiveSchema}" TO "{operatorRole}";
        GRANT SELECT, INSERT ON "{interactiveSchema}"."AspNetUsers", "{interactiveSchema}"."AspNetRoles",
            "{interactiveSchema}"."AspNetUserRoles", "{interactiveSchema}"."BootstrapRecords",
            "{interactiveSchema}"."RoleAccessGrants" TO "{operatorRole}";
        GRANT UPDATE ON "{interactiveSchema}"."AspNetUsers" TO "{operatorRole}";
        """;
    await command.ExecuteNonQueryAsync();
}
var interactiveConnection = new NpgsqlConnectionStringBuilder(operatorConnection.ConnectionString)
{
    SearchPath = interactiveSchema
};
var probe = new ProcessStartInfo("python3")
{
    RedirectStandardOutput = true,
    RedirectStandardError = true,
    UseShellExecute = false
};
probe.ArgumentList.Add(Path.GetFullPath("backend.integration/interactive_probe.py"));
probe.ArgumentList.Add(Path.GetFullPath("backend/bin/Release/net10.0/Aimscams.Enterprise.Api.dll"));
probe.Environment.Remove("CAMS_TEST_ADMIN");
probe.Environment.Remove("CAMS_TEST_RESTRICTED");
probe.Environment["ConnectionStrings__Enterprise"] = interactiveConnection.ConnectionString;
probe.Environment["ASPNETCORE_ENVIRONMENT"] = "Development";
probe.Environment["DOTNET_ENVIRONMENT"] = "Development";
using (var process = Process.Start(probe) ?? throw new InvalidOperationException("Could not start interactive probe."))
{
    using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
    try
    {
        await process.WaitForExitAsync(timeout.Token);
    }
    catch (OperationCanceledException)
    {
        process.Kill(entireProcessTree: true);
        throw new TimeoutException("Interactive provisioning probe timed out.");
    }
    if (process.ExitCode != 0) throw new InvalidOperationException("Interactive provisioning probe failed.");
}
await using (var db = new EnterpriseDbContext(interactiveOptions))
{
    var user = await db.Users.SingleAsync();
    var audit = await db.BootstrapRecords.SingleAsync();
    if (user.NormalizedUserName != "INTERACTIVE@EXAMPLE.INVALID" ||
        audit.AdministratorId != user.Id || audit.DatabaseOperator != operatorRole || user.TwoFactorEnabled)
    {
        throw new InvalidOperationException("Interactive provisioning persisted an unexpected user or audit record.");
    }
}
Console.WriteLine("Interactive synthetic administrator provisioned with the dedicated operator login.");

try
{
    await Provision(unprivileged, "unauthorized@example.invalid", "Synthetic-Aa1!long");
    throw new Exception("Unauthorized operator was accepted.");
}
catch (UnauthorizedAccessException)
{
    Console.WriteLine("Unauthorized operator rejected.");
}

var weakPasswordRejected = false;
try
{
    await Provision(authorizedOperator, "invalid@example.invalid", "short");
}
catch (InvalidOperationException)
{
    weakPasswordRejected = true;
}
if (!weakPasswordRejected) throw new Exception("Weak password was accepted.");
await using (var scope = privileged.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
    if (await db.Users.AnyAsync() || await db.Roles.AnyAsync() || await db.BootstrapRecords.AnyAsync())
        throw new Exception("Rejected provisioning was not rolled back.");
    Console.WriteLine("Weak password rejected and transaction rolled back.");
}

await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"""
        CREATE FUNCTION "{schema}".synthetic_reject_bootstrap() RETURNS trigger
        LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic audit failure'; END $$;
        CREATE TRIGGER synthetic_reject_bootstrap BEFORE INSERT ON "{schema}"."BootstrapRecords"
        FOR EACH ROW EXECUTE FUNCTION "{schema}".synthetic_reject_bootstrap();
        """;
    await command.ExecuteNonQueryAsync();
}
var auditFailureObserved = false;
try
{
    await Provision(authorizedOperator, "rollback@example.invalid", "Synthetic-Aa1!long");
}
catch (DbUpdateException error) when (error.InnerException is PostgresException
{ SqlState: PostgresErrorCodes.RaiseException })
{
    auditFailureObserved = true;
}
if (!auditFailureObserved) throw new Exception("Synthetic audit failure was not observed.");
await using (var scope = privileged.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
    if (await db.Users.AnyAsync() || await db.Roles.AnyAsync() || await db.BootstrapRecords.AnyAsync())
        throw new Exception("Audit failure did not roll back provisioning.");
}
await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"""
        DROP TRIGGER synthetic_reject_bootstrap ON "{schema}"."BootstrapRecords";
        DROP FUNCTION "{schema}".synthetic_reject_bootstrap();
        """;
    await command.ExecuteNonQueryAsync();
}
Console.WriteLine("Synthetic audit failure rolled back user and role.");

await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"""
        CREATE FUNCTION "{schema}".synthetic_interrupt_bootstrap() RETURNS trigger
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
        AS $$ BEGIN PERFORM pg_terminate_backend(pg_backend_pid()); RETURN NEW; END $$;
        CREATE TRIGGER synthetic_interrupt_bootstrap BEFORE INSERT ON "{schema}"."BootstrapRecords"
        FOR EACH ROW EXECUTE FUNCTION "{schema}".synthetic_interrupt_bootstrap();
        """;
    await command.ExecuteNonQueryAsync();
}
var interruptionObserved = false;
try
{
    await Provision(authorizedOperator, "interrupt@example.invalid", "Synthetic-Aa1!long");
}
catch (Exception error) when (HasDatabaseInterruption(error))
{
    interruptionObserved = true;
}
if (!interruptionObserved) throw new Exception("Synthetic interruption was not observed.");
await using (var scope = privileged.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
    if (await db.Users.AnyAsync() || await db.Roles.AnyAsync() || await db.BootstrapRecords.AnyAsync())
        throw new Exception("Interrupted provisioning did not roll back.");
}
await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"""
        DROP TRIGGER synthetic_interrupt_bootstrap ON "{schema}"."BootstrapRecords";
        DROP FUNCTION "{schema}".synthetic_interrupt_bootstrap();
        """;
    await command.ExecuteNonQueryAsync();
}
Console.WriteLine("Interrupted transaction rolled back user and role.");

async Task<bool> Attempt(string email)
{
    try
    {
        await Provision(authorizedOperator, email, "Synthetic-Aa1!long");
        return true;
    }
    catch (InvalidOperationException error) when (error.Message.Contains("empty user store"))
    {
        return false;
    }
    catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.SerializationFailure)
    {
        return false;
    }
    catch (DbUpdateException error) when (error.InnerException is PostgresException
    { SqlState: PostgresErrorCodes.SerializationFailure })
    {
        return false;
    }
}
var results = await Task.WhenAll(Attempt("first@example.invalid"), Attempt("second@example.invalid"));
if (results.Count(result => result) != 1) throw new Exception("Concurrent provisioning was not exactly once.");
try
{
    await Provision(authorizedOperator, "duplicate@example.invalid", "Synthetic-Aa1!long");
    throw new Exception("Repeated provisioning was accepted.");
}
catch (InvalidOperationException error) when (error.Message.Contains("empty user store"))
{
    Console.WriteLine("Repeated provisioning rejected.");
}

await using (var scope = privileged.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
    var users = await db.Users.ToListAsync();
    var records = await db.BootstrapRecords.ToListAsync();
    if (users.Count != 1 || records.Count != 1 || records[0].AdministratorId != users[0].Id ||
        records[0].DatabaseOperator != operatorRole || users[0].PasswordHash is null ||
        users[0].PasswordHash!.Contains("Synthetic-Aa1!long") || users[0].TwoFactorEnabled)
        throw new Exception("Incorrect user or bootstrap audit state.");
    var manager = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
    if (!await manager.CheckPasswordAsync(users[0], "Synthetic-Aa1!long") ||
        await manager.CheckPasswordAsync(users[0], "incorrect") ||
        !await manager.IsInRoleAsync(users[0], "Admin"))
        throw new Exception("Incorrect password or role.");
    Console.WriteLine("Concurrent provision created one user and one bootstrap record.");

    var key = RandomNumberGenerator.GetBytes(32);
    var (challenge, code) = EmailChallenge.Create(users[0].Id, "sign-in", key, DateTimeOffset.UtcNow);
    db.EmailChallenges.Add(challenge);
    await db.SaveChangesAsync();

    await using var competingScope = privileged.CreateAsyncScope();
    var competingDb = competingScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
    var competingChallenge = await competingDb.EmailChallenges.SingleAsync(item => item.Id == challenge.Id);
    if (!challenge.TryConsume(code, key, DateTimeOffset.UtcNow) ||
        !competingChallenge.TryConsume(code, key, DateTimeOffset.UtcNow))
        throw new Exception("Challenge code was not accepted.");
    await db.SaveChangesAsync();
    try
    {
        await competingDb.SaveChangesAsync();
        throw new Exception("Concurrent challenge consumption was accepted twice.");
    }
    catch (DbUpdateConcurrencyException)
    {
        Console.WriteLine("Concurrent email challenge consumption rejected.");
    }

    var migrator = db.GetService<IMigrator>();
    // Roll back to the intentionally irreversible RestoreLoanServicingSchema boundary,
    // then migrate forward again to verify all subsequent migrations down and up.
    await migrator.MigrateAsync("20261210123850_RestoreLoanServicingSchema");
    await migrator.MigrateAsync();
    Console.WriteLine("Bootstrap migration down and up completed in the synthetic schema.");
}
await using (var connection = new NpgsqlConnection(admin))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"""
        REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA "{schema}" FROM "{operatorRole}";
        REVOKE USAGE ON SCHEMA "{schema}" FROM "{operatorRole}";
        REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA "{interactiveSchema}" FROM "{operatorRole}";
        REVOKE USAGE ON SCHEMA "{interactiveSchema}" FROM "{operatorRole}";
        REVOKE CONNECT ON DATABASE aimscams_enterprise_test FROM "{operatorRole}";
        REVOKE aimscams_bootstrap_operator FROM "{operatorRole}";
        DROP ROLE "{operatorRole}";
        """;
    await command.ExecuteNonQueryAsync();
}
Console.WriteLine($"Synthetic test schema retained: {schema}");

static bool HasDatabaseInterruption(Exception error)
{
    for (Exception? current = error; current is not null; current = current.InnerException)
    {
        if (current is PostgresException { SqlState: PostgresErrorCodes.AdminShutdown } ||
            current is NpgsqlException and not PostgresException)
        {
            return true;
        }
    }
    return false;
}

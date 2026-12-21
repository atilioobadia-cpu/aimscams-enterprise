using System.Net;
using System.Security.Claims;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;

namespace Aimscams.Enterprise.Api.Tests;

public class OrganisationSettingsEndpointTests
{
    [Fact]
    public async Task Granted_user_can_create_and_read_organisation_settings()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.organisation.view" });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.organisation.edit" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        // Initially no settings exist
        var getResponse = await client.GetAsync("/api/settings/account");
        Assert.Equal(HttpStatusCode.NotFound, getResponse.StatusCode);

        // Create settings via PUT
        var putResponse = await client.PutAsJsonAsync("/api/settings/account", new
        {
            name = "Mafanikio Finance Services Limited",
            address = "P.O. Box 14129, Dar es Salaam",
            registrationNumber = "REG-2020-001",
            licenceNumber = "LIC-TZ-001",
            taxNumber = "TIN-123-456-789",
            moduleTypeName = "Loan, Savings, Shares",
            mode = "Production",
            stage = 1,
            kycStatus = 0,
        });
        Assert.Equal(HttpStatusCode.OK, putResponse.StatusCode);
        Assert.DoesNotContain("mpin", await putResponse.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);

        // Legacy credential-like data remains in the model for compatibility,
        // but is neither editable through this endpoint nor returned to clients.
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var stored = await db.OrganisationSettings.SingleAsync();
            stored.Mpin = "legacy-sensitive-value";
            await db.SaveChangesAsync();
        }

        // Read back
        var readResponse = await client.GetAsync("/api/settings/account");
        Assert.Equal(HttpStatusCode.OK, readResponse.StatusCode);
        var readJson = await readResponse.Content.ReadAsStringAsync();
        Assert.DoesNotContain("mpin", readJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("legacy-sensitive-value", readJson, StringComparison.Ordinal);
        var settings = System.Text.Json.JsonSerializer.Deserialize<OrganisationSettings>(readJson,
            new System.Text.Json.JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        Assert.NotNull(settings);
        Assert.Equal("Mafanikio Finance Services Limited", settings!.Name);
        Assert.Equal("P.O. Box 14129, Dar es Salaam", settings.Address);
    }

    [Fact]
    public async Task Ungranted_user_cannot_access_organisation_settings()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/settings/account");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task View_only_user_cannot_update_organisation_settings()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = role,
                InstitutionId = institution,
                InstitutionWide = true,
                Permission = "settings.organisation.view"
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PutAsJsonAsync("/api/settings/account", new { name = "Unauthorized update" });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        using var verifyScope = app.Services.CreateScope();
        Assert.Empty(await verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>()
            .OrganisationSettings.ToListAsync());
    }

    private static WebApplicationFactory<Program> CreateApp(string database) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
            services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
            services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
        }));

    private sealed class SyntheticIdentityFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.UseRouting();
            app.Use(async (context, nextMiddleware) =>
            {
                if (Guid.TryParse(context.Request.Headers["X-Test-User"], out var id))
                {
                    context.User = new ClaimsPrincipal(new ClaimsIdentity(
                        [new Claim(ClaimTypes.NameIdentifier, id.ToString()), new Claim("amr", "mfa")], "synthetic"));
                }
                await nextMiddleware();
            });
            next(app);
        };
    }
}

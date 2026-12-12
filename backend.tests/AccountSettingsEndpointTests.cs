using System.Net;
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

public class AccountSettingsEndpointTests
{
    [Fact]
    public async Task Granted_user_gets_organisation_settings()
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
            db.OrganisationSettings.Add(new OrganisationSettings { InstitutionId = institution, Name = "Test Org", WakandiId = "999", Stage = 2, KycStatus = 1, Mode = "STANDARD", ModuleTypeName = "Microfinance" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/settings/account");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var settings = await response.Content.ReadFromJsonAsync<OrganisationSettings>();
        Assert.NotNull(settings);
        Assert.Equal("Test Org", settings.Name);
    }

    [Fact]
    public async Task User_without_grant_is_forbidden()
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
                    context.User = new System.Security.Claims.ClaimsPrincipal(
                        new System.Security.Claims.ClaimsIdentity(
                            new[] { new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, id.ToString()), new System.Security.Claims.Claim("amr", "mfa") },
                            "synthetic"));
                }
                await nextMiddleware();
            });
            next(app);
        };
    }
}
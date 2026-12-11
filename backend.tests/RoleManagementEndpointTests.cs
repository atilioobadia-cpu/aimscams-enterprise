using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public class RoleManagementEndpointTests
{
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

    private static async Task SeedAdmin(
        IServiceScope scope,
        Guid userId,
        Guid institutionId,
        Guid roleId,
        string permission)
    {
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institutionId, NormalizedUserName = "ADMIN" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institutionId,
            InstitutionWide = true,
            Permission = permission,
        });
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task Role_details_list_returns_objects_with_permissions()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var adminRole = Guid.NewGuid();
        var staffRole = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedAdmin(scope, userId, institution, adminRole, "settings.role.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Roles.AddRange(
                new IdentityRole<Guid> { Id = staffRole, Name = "Staff", NormalizedName = "STAFF" },
                new IdentityRole<Guid> { Id = adminRole, Name = "Admin", NormalizedName = "ADMIN" });
            db.RoleAccessGrants.AddRange(
                new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = staffRole, InstitutionId = institution, InstitutionWide = true, Permission = "clients.view" },
                new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = staffRole, InstitutionId = institution, InstitutionWide = true, Permission = "clients.edit" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/settings/roles/details");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var roles = await response.Content.ReadFromJsonAsync<List<RoleDetailView>>();
        Assert.NotNull(roles);
        Assert.Equal(2, roles.Count);
        var staff = Assert.Single(roles, role => role.Name == "Staff");
        Assert.Equal(2, staff.Permissions.Count);
        Assert.Contains("clients.view", staff.Permissions);
    }

    [Fact]
    public async Task Role_details_list_requires_grant()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedAdmin(scope, userId, institution, role, "settings.user.view");
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/settings/roles/details");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Update_role_replaces_permissions()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var adminRole = Guid.NewGuid();
        var targetRole = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedAdmin(scope, userId, institution, adminRole, "settings.role.edit");
            var store = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
            await store.CreateAsync(new IdentityRole<Guid>("Target") { Id = targetRole });
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = targetRole, InstitutionId = institution, InstitutionWide = true, Permission = "clients.view" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new CreateRoleInput("Target", "Target", null, new[] { "loans.view" });
        var response = await client.PutAsJsonAsync($"/api/settings/roles/{targetRole}", input);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var permissions = await db.RoleAccessGrants
                .Where(grant => grant.RoleId == targetRole && grant.InstitutionId == institution)
                .Select(grant => grant.Permission).ToListAsync();
            Assert.Equal(new[] { "loans.view" }, permissions);
        }
    }
}

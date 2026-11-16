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

public class DashboardEndpointTests
{
    [Fact]
    public async Task Authenticated_granted_user_gets_scoped_database_totals()
    {
        var database = Guid.NewGuid().ToString();
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(database);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, BranchId = branch, Permission = "dashboard.members.view" });
            for (var index = 0; index < 3; index++)
            {
                db.Clients.Add(new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, FullName = "Synthetic", ReferenceNo = $"test-{index}", Status = "ACTIVE" });
            }
            db.Clients.Add(new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = Guid.NewGuid(), FullName = "Other branch", ReferenceNo = "other" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/dashboard/members");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var totals = await response.Content.ReadFromJsonAsync<MemberResponse>();
        Assert.NotNull(totals);
        Assert.Equal("3", totals.TotalMembers);
        Assert.Equal("3", totals.ActiveMembers);
    }

    [Fact]
    public async Task Granted_user_with_no_clients_gets_zero_totals()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "EMPTY" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "dashboard.members.view" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/dashboard/members");
        var totals = await response.Content.ReadFromJsonAsync<MemberResponse>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(totals);
        Assert.Equal("0", totals.TotalMembers);
        Assert.Equal("0", totals.ActiveMembers);
    }

    [Fact]
    public async Task Anonymous_and_ungranted_users_are_rejected()
    {
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/dashboard/members")).StatusCode);
        client.DefaultRequestHeaders.Add("X-Test-User", Guid.NewGuid().ToString());
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/dashboard/members")).StatusCode);
    }

    private static WebApplicationFactory<Program> CreateApp(string database) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
            services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
            services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
        }));

    private sealed record MemberResponse(string TotalMembers, string ActiveMembers);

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

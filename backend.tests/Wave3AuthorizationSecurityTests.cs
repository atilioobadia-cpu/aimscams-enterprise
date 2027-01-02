using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.Security;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class Wave3AuthorizationSecurityTests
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

    [Fact]
    public async Task Branch_scoped_grants_cannot_access_institution_wide_user_or_role_admin()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var roleId = Guid.NewGuid();

        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institutionId, NormalizedUserName = "BRANCHADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
            foreach (var permission in new[] { "settings.user.view", "settings.user.edit", "settings.role.view", "settings.role.create", "settings.role.edit", "settings.role.delete" })
            {
                db.RoleAccessGrants.Add(new RoleAccessGrant
                {
                    Id = Guid.NewGuid(),
                    RoleId = roleId,
                    InstitutionId = institutionId,
                    InstitutionWide = false,
                    BranchId = branchId,
                    Permission = permission
                });
            }
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/settings/users")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/settings/users/{userId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/settings/roles")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/settings/roles/details")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/api/settings/roles", new CreateRoleInput("Rogue", "Rogue", null, ["loans.view"]))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync($"/api/settings/roles/{roleId}", new CreateRoleInput("Rogue", "Rogue", null, ["loans.view"]))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync($"/api/settings/roles/{roleId}")).StatusCode);
    }

    [Fact]
    public async Task Permission_catalog_rejects_unknown_permissions_and_allows_valid_field_codes()
    {
        Assert.True(PermissionCatalog.IsValid("loans.view"));
        Assert.True(PermissionCatalog.IsValid("field:nationalId:read"));
        Assert.True(PermissionCatalog.IsValid("field:*:write"));
        Assert.False(PermissionCatalog.IsValid("superadmin.all"));
        Assert.False(PermissionCatalog.IsValid("field:bad space:read"));
        Assert.False(PermissionCatalog.IsValid("field:id:delete"));

        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institutionId, NormalizedUserName = "ADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleId, InstitutionId = institutionId, InstitutionWide = true, Permission = "settings.role.create" });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var bad = await client.PostAsJsonAsync("/api/settings/roles", new CreateRoleInput("BadRole", "BadRole", null, ["superadmin.all"]));
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);

        var ok = await client.PostAsJsonAsync("/api/settings/roles", new CreateRoleInput("GoodRole", "GoodRole", null, ["loans.view", "field:nationalId:read", "loans.view"]));
        Assert.Equal(HttpStatusCode.Created, ok.StatusCode);
    }

    [Fact]
    public async Task Role_management_isolates_foreign_roles_and_preserves_shared_identity_role_on_delete()
    {
        var instA = Guid.NewGuid();
        var instB = Guid.NewGuid();
        var foreignOnlyRole = Guid.NewGuid();
        var sharedRole = Guid.NewGuid();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase("w3-roles-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<EnterpriseDbContext>();
        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var roleMgr = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var svc = new RoleManagementService(roleMgr, db);

        await roleMgr.CreateAsync(new IdentityRole<Guid>("ForeignOnly") { Id = foreignOnlyRole });
        await roleMgr.CreateAsync(new IdentityRole<Guid>("SharedRole") { Id = sharedRole });
        db.RoleAccessGrants.AddRange(
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = foreignOnlyRole, InstitutionId = instB, InstitutionWide = true, Permission = "clients.view" },
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = sharedRole, InstitutionId = instA, InstitutionWide = true, Permission = "clients.view" },
            new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = sharedRole, InstitutionId = instB, InstitutionWide = true, Permission = "loans.view" });
        await db.SaveChangesAsync();

        var visibleToA = await svc.ListAsync(instA, CancellationToken.None);
        Assert.DoesNotContain(visibleToA, r => r.Id == foreignOnlyRole);
        Assert.Contains(visibleToA, r => r.Id == sharedRole);
        Assert.Null(await svc.GetByIdAsync(instA, foreignOnlyRole, CancellationToken.None));

        await svc.DeleteAsync(instA, sharedRole, CancellationToken.None);
        Assert.NotNull(await roleMgr.FindByIdAsync(sharedRole.ToString()));
        Assert.Empty(await db.RoleAccessGrants.Where(g => g.RoleId == sharedRole && g.InstitutionId == instA).ToListAsync());
        Assert.Single(await db.RoleAccessGrants.Where(g => g.RoleId == sharedRole && g.InstitutionId == instB).ToListAsync());
    }

    [Fact]
    public async Task Inviting_or_updating_user_with_specific_branches_disables_all_branches_flag()
    {
        var inst = Guid.NewGuid();
        var branchA = Guid.NewGuid();
        var foreignBranch = Guid.NewGuid();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase("w3-branch-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<EnterpriseDbContext>();
        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var userMgr = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var roleMgr = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();

        db.Branches.AddRange(
            new Branch { Id = branchA, InstitutionId = inst, Name = "Main", Region = "R", District = "D", NumberOfEmployees = 1, IsActive = true },
            new Branch { Id = foreignBranch, InstitutionId = Guid.NewGuid(), Name = "Foreign", Region = "R", District = "D", NumberOfEmployees = 1, IsActive = true });
        await db.SaveChangesAsync();

        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Frontend:BaseUrl"] = "https://cams.example.invalid"
        }).Build();
        var inviteSvc = new UserInvitationService(userMgr, roleMgr, db, new NullSender(), TimeProvider.System,
            scope.ServiceProvider.GetRequiredService<ILogger<UserInvitationService>>(), config, new FakeHostEnvironment("Production"));

        await Assert.ThrowsAsync<ArgumentException>(() => inviteSvc.InviteAsync(inst,
            new CreateUserInput("bad@example.invalid", "A", null, "B", null, null, [], [foreignBranch], false, false, true, null),
            CancellationToken.None));

        var invited = await inviteSvc.InviteAsync(inst,
            new CreateUserInput("branchuser@example.invalid", "A", null, "B", null, null, [], [branchA], false, false, true, null),
            CancellationToken.None);
        var createdUser = await db.Users.SingleAsync(u => u.Id == invited.UserId);
        Assert.False(createdUser.HasAccessToAllBranches);

        var mgmt = new UserManagementService(userMgr, db);
        await mgmt.UpdateAsync(inst, invited.UserId,
            new CreateUserInput("branchuser@example.invalid", "A", null, "B", null, null, [], [], false, false, true, null),
            CancellationToken.None);
        Assert.True((await db.Users.SingleAsync(u => u.Id == invited.UserId)).HasAccessToAllBranches);
    }

    [Fact]
    public async Task Field_permissions_fail_closed_for_ungranted_user_once_institution_configures_any_field_grant()
    {
        var inst = Guid.NewGuid();
        var userA = Guid.NewGuid();
        var userB = Guid.NewGuid();
        var roleA = Guid.NewGuid();
        var roleB = Guid.NewGuid();

        var services = new ServiceCollection();
        services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase("w3-field-" + Guid.NewGuid()));
        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        db.Users.AddRange(
            new StaffUser { Id = userA, InstitutionId = inst, NormalizedUserName = "A" },
            new StaffUser { Id = userB, InstitutionId = inst, NormalizedUserName = "B" });
        db.UserRoles.AddRange(
            new IdentityUserRole<Guid> { UserId = userA, RoleId = roleA },
            new IdentityUserRole<Guid> { UserId = userB, RoleId = roleB });
        await db.SaveChangesAsync();

        var fieldSvc = new FieldPermissionService(db);
        // No field:* grants in institution -> backward-compatible allow.
        Assert.True(await fieldSvc.IsAllowedAsync(userB, "nationalId", "read", CancellationToken.None));

        // Once roleA gets a field:* grant, userB (without any field:* grant) must fail closed.
        db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleA, InstitutionId = inst, InstitutionWide = true, Permission = "field:nationalId:read" });
        await db.SaveChangesAsync();

        Assert.True(await fieldSvc.IsAllowedAsync(userA, "nationalId", "read", CancellationToken.None));
        Assert.False(await fieldSvc.IsAllowedAsync(userB, "nationalId", "read", CancellationToken.None));
    }

    [Fact]
    public async Task Admin_ip_binding_logs_empty_allowlist_warning_only_once()
    {
        var logger = new CountingLogger<AdminIpBindingMiddleware>();
        var config = new ConfigurationBuilder().Build();
        var middleware = new AdminIpBindingMiddleware(_ => Task.CompletedTask, config, logger);
        var services = new ServiceCollection().AddSingleton<IWebHostEnvironment>(new FakeWebHostEnvironment("Production")).BuildServiceProvider();

        for (var i = 0; i < 3; i++)
        {
            var ctx = new DefaultHttpContext { RequestServices = services };
            await middleware.InvokeAsync(ctx);
        }

        Assert.Equal(1, logger.WarningCount);
    }

    private sealed class NullSender : IEmailSender
    {
        public Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken, string? htmlBody = null) =>
            Task.CompletedTask;
    }

    private sealed class CountingLogger<T> : ILogger<T>
    {
        public int WarningCount { get; private set; }
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (logLevel == LogLevel.Warning) WarningCount++;
        }
    }

    private sealed class FakeHostEnvironment(string name) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = name;
        public string ApplicationName { get; set; } = "Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class FakeWebHostEnvironment(string name) : IWebHostEnvironment
    {
        public string EnvironmentName { get; set; } = name;
        public string ApplicationName { get; set; } = "Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }
}

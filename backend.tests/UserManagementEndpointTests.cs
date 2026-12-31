using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.Settings;

namespace Aimscams.Enterprise.Api.Tests;

public class UserManagementEndpointTests
{
    private static WebApplicationFactory<Program> CreateApp(string database) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Email:SmtpHost", "smtp.example.invalid");
            builder.UseSetting("Email:SmtpPort", "587");
            builder.UseSetting("Email:Sender", "noreply@example.invalid");
            builder.UseSetting("Email:Username", "noreply@example.invalid");
            builder.UseSetting("Email:Password", "synthetic-ci-smtp-password");
            builder.ConfigureLogging(logging => logging.ClearProviders());
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
                services.RemoveAll<IEmailSender>();
                services.AddSingleton<IEmailSender, NoOpEmailSender>();
                services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
            });
        });

    private sealed class NoOpEmailSender : IEmailSender
    {
        public Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken, string? htmlBody = null) =>
            Task.CompletedTask;
    }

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
                        [new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, id.ToString()), new System.Security.Claims.Claim("amr", "mfa")], "synthetic"));
                }
                await nextMiddleware();
            });
            next(app);
        };
    }

    [Fact]
    public async Task List_users_requires_grant()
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

        var response = await client.GetAsync("/api/settings/users");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Invite_user_creates_user_with_roles()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "ADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.user.create" });
            db.Roles.Add(new IdentityRole<Guid> { Id = Guid.NewGuid(), Name = "Admin", NormalizedName = "ADMIN" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new CreateUserInput("Test", null, "User", "test@example.invalid", "+255", "123456789", new[] { "Admin" }, null, false, false, true, null);
        var response = await client.PostAsJsonAsync("/api/settings/users/invite", input);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var created = await db.Users.FirstOrDefaultAsync(u => u.Email == "test@example.invalid");
            Assert.NotNull(created);
            Assert.Equal(institution, created.InstitutionId);
        }
    }

    [Fact]
    public async Task Invite_user_persists_teller_info()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "ADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.user.create" });
            db.Roles.Add(new IdentityRole<Guid> { Id = Guid.NewGuid(), Name = "Admin", NormalizedName = "ADMIN" });
            db.Branches.Add(new Branch { Id = branchId, InstitutionId = institution, Name = "Main", Region = "R", District = "D", NumberOfEmployees = 1, IsDefault = true, IsActive = true, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow });
            var coaGroup = new CoaGroup { Id = Guid.NewGuid(), InstitutionId = institution, Code = "G", Name = "Group", GroupType = "Asset" };
            db.CoaGroups.Add(coaGroup);
            db.CoaLedgers.Add(new CoaLedger { Id = ledgerId, InstitutionId = institution, Code = "1001", Name = "Cash", GroupId = coaGroup.Id, IsActive = true });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var tellerInput = new TellerInfoInput(branchId, "Teller One", ledgerId, null, ledgerId, ledgerId, false, false, false, new[] { "Cash" }, "Any Time", "Today", null, new[] { "Deposit" }, new[] { "Record Receipt" });
        var input = new CreateUserInput("Teller", null, "User", "teller@example.invalid", "+255", "123456789", new[] { "Admin" }, null, false, true, true, tellerInput);
        var response = await client.PostAsJsonAsync("/api/settings/users/invite", input);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var created = await db.Users.FirstOrDefaultAsync(u => u.Email == "teller@example.invalid");
            Assert.NotNull(created);
            Assert.True(created.IsTeller);
            var teller = await db.TellerInfos.FirstOrDefaultAsync(t => t.UserId == created.Id);
            Assert.NotNull(teller);
            Assert.Equal("Teller One", teller.TellerName);
            Assert.Equal(branchId, teller.BranchId);
        }
    }

    [Fact]
    public async Task Accept_invitation_rejects_invalid_token()
    {
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.PostAsJsonAsync("/api/settings/users/accept-invitation", new { Token = "invalid", Password = "NewPass123!" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Get_user_returns_detail()
    {
        var userId = Guid.NewGuid();
        var targetId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "ADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.user.view" });
            db.Users.Add(new StaffUser { Id = targetId, InstitutionId = institution, FullName = "Test User", Email = "target@example.invalid", NormalizedUserName = "TARGET", CountryCode = "+255", PhoneNumber = "123", IsDisabled = false, HasWBAAccess = true });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync($"/api/settings/users/{targetId}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var detail = await response.Content.ReadFromJsonAsync<UserDetailView>();
        Assert.NotNull(detail);
        Assert.Equal("target@example.invalid", detail.Email);
        Assert.True(detail.HasWBAAccess);
    }

    [Fact]
    public async Task Update_user_modifies_fields()
    {
        var userId = Guid.NewGuid();
        var targetId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "ADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.user.edit" });
            db.Users.Add(new StaffUser { Id = targetId, InstitutionId = institution, FullName = "Old Name", Email = "target@example.invalid", NormalizedUserName = "TARGET", IsDisabled = false });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new CreateUserInput("New", null, "Name", "target@example.invalid", "+255", "987654321", null, null, true, false, true, null);
        var response = await client.PutAsJsonAsync($"/api/settings/users/{targetId}", input);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var updated = await db.Users.FindAsync(targetId);
            Assert.NotNull(updated);
            Assert.Equal("New Name", updated.FullName);
            Assert.True(updated.HasWBAAccess);
        }
    }

    [Fact]
    public async Task Update_user_persists_roles_and_branch_access()
    {
        var userId = Guid.NewGuid();
        var targetId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var adminRole = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "ADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = adminRole });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = adminRole, InstitutionId = institution, InstitutionWide = true, Permission = "settings.user.edit" });
            db.Roles.Add(new IdentityRole<Guid> { Id = Guid.NewGuid(), Name = "Staff", NormalizedName = "STAFF" });
            db.Roles.Add(new IdentityRole<Guid> { Id = adminRole, Name = "Admin", NormalizedName = "ADMIN" });
            db.Users.Add(new StaffUser { Id = targetId, InstitutionId = institution, Email = "target@example.invalid", NormalizedUserName = "TARGET", SecurityStamp = Guid.NewGuid().ToString() });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = targetId, RoleId = adminRole });
            db.UserBranchAccesses.Add(new UserBranchAccess { Id = Guid.NewGuid(), UserId = targetId, InstitutionId = institution, BranchId = Guid.NewGuid() });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new CreateUserInput("New", null, "Name", "target@example.invalid", "+255", "987654321",
            new[] { "Staff" }, new[] { branchId }, true, false, true, null);
        var response = await client.PutAsJsonAsync($"/api/settings/users/{targetId}", input);
        var failureBody = await response.Content.ReadAsStringAsync();

        Assert.True(response.StatusCode == HttpStatusCode.NoContent, $"Status {response.StatusCode}: {failureBody}");
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var roles = await db.UserRoles.Where(link => link.UserId == targetId)
                .Join(db.Roles, link => link.RoleId, role => role.Id, (_, role) => role.Name!).ToListAsync();
            Assert.Equal(new[] { "Staff" }, roles);
            var branches = await db.UserBranchAccesses.Where(link => link.UserId == targetId)
                .Select(link => link.BranchId).ToListAsync();
            Assert.Equal(new[] { branchId }, branches);
        }
    }

    [Fact]
    public async Task Update_user_from_other_institution_is_not_found()
    {
        var userId = Guid.NewGuid();
        var targetId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var adminRole = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "ADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = adminRole });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = adminRole, InstitutionId = institution, InstitutionWide = true, Permission = "settings.user.edit" });
            db.Users.Add(new StaffUser { Id = targetId, InstitutionId = Guid.NewGuid(), Email = "other@example.invalid", NormalizedUserName = "OTHER" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new CreateUserInput("Other", null, "User", "other@example.invalid", "+255", "123", null, null, true, false, true, null);
        var response = await client.PutAsJsonAsync($"/api/settings/users/{targetId}", input);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var untouched = await db.Users.FindAsync(targetId);
            Assert.NotNull(untouched);
            Assert.Null(untouched.FullName);
        }
    }

    [Fact]
    public async Task Update_user_requires_edit_grant()
    {
        var userId = Guid.NewGuid();
        var targetId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var adminRole = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "ADMIN" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = adminRole });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = adminRole, InstitutionId = institution, InstitutionWide = true, Permission = "settings.user.view" });
            db.Users.Add(new StaffUser { Id = targetId, InstitutionId = institution, Email = "target@example.invalid", NormalizedUserName = "TARGET" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new CreateUserInput("Denied", null, "User", "target@example.invalid", "+255", "123", null, null, true, false, true, null);
        var response = await client.PutAsJsonAsync($"/api/settings/users/{targetId}", input);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var untouched = await db.Users.FindAsync(targetId);
            Assert.NotNull(untouched);
            Assert.Null(untouched.FullName);
        }
    }
}

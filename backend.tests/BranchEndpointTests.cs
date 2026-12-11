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

public class BranchEndpointTests
{
    [Fact]
    public async Task Granted_user_lists_institution_branches()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.branch.view" });
            db.Branches.Add(new Branch { Id = branch, InstitutionId = institution, Name = "Main Branch", Region = "Dar es Salaam", District = "Kinondoni", NumberOfEmployees = 5, IsDefault = true, IsActive = true, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/settings/branches");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/json", response.Content.Headers.ContentType?.MediaType);
        var list = await response.Content.ReadFromJsonAsync<List<BranchView>>();
        Assert.NotNull(list);
        Assert.Single(list);
        Assert.Equal("Main Branch", list[0].Name);
    }

    [Fact]
    public async Task Anonymous_request_is_unauthorized()
    {
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        var response = await client.GetAsync("/api/settings/branches");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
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

        var response = await client.GetAsync("/api/settings/branches");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Create_branch_validates_required_fields()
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
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.branch.create" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new BranchInput("", null, null, "", "", null, 0, null, false, null, null);
        var response = await client.PostAsJsonAsync("/api/settings/branches", input);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Create_branch_demotes_previous_default()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        var existing = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.branch.create" });
            db.Branches.Add(new Branch { Id = existing, InstitutionId = institution, Name = "Old default", Region = "Region", District = "District", NumberOfEmployees = 1, IsDefault = true, IsActive = true, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var schedule = new List<BranchScheduleInput>
        {
            new("Monday", true, "08:00", "17:00"),
            new("Tuesday", true, "08:00", "17:00"),
            new("Wednesday", true, "08:00", "17:00"),
            new("Thursday", true, "08:00", "17:00"),
            new("Friday", true, "08:00", "17:00"),
            new("Saturday", true, "08:00", "17:00"),
            new("Sunday", false, null, null),
        };
        var input = new BranchInput("New default", "ND", null, "Region", "District", null, 2, null, true, schedule, null);
        var response = await client.PostAsJsonAsync("/api/settings/branches", input);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.Content.ReadFromJsonAsync<BranchView>();
        Assert.NotNull(created);
        Assert.True(created.IsDefault);

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var old = await db.Branches.FindAsync(existing);
            Assert.NotNull(old);
            Assert.False(old.IsDefault);
        }
    }

    [Fact]
    public async Task Edit_branch_returns_not_found_for_other_institution()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var role = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.branch.edit" });
            db.Branches.Add(new Branch { Id = branch, InstitutionId = otherInstitution, Name = "Foreign", Region = "R", District = "D", NumberOfEmployees = 1, IsDefault = false, IsActive = true, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new BranchInput("Renamed", null, null, "R", "D", null, 1, null, false, null, null);
        var response = await client.PutAsJsonAsync($"/api/settings/branches/{branch}", input);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Duplicate_name_returns_conflict()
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
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.branch.create" });
            db.Branches.Add(new Branch { Id = Guid.NewGuid(), InstitutionId = institution, Name = "Existing", Region = "R", District = "D", NumberOfEmployees = 1, IsDefault = true, IsActive = true, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var input = new BranchInput("Existing", null, null, "Region", "District", null, 1, null, false, null, null);
        var response = await client.PostAsJsonAsync("/api/settings/branches", input);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Edit_branch_updates_child_rows_without_replacing_them()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var role = Guid.NewGuid();
        var mondayId = Guid.NewGuid();
        var specialDateId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.branch.edit" });
            db.Branches.Add(new Branch
            {
                Id = branchId,
                InstitutionId = institution,
                Name = "Existing",
                Code = "EX",
                Region = "Region",
                District = "District",
                NumberOfEmployees = 1,
                IsDefault = false,
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
                WeeklySchedule =
                [
                    new BranchScheduleDay { Id = mondayId, BranchId = branchId, Day = DayOfWeek.Monday, IsOpen = true, OpenMinute = 8 * 60, CloseMinute = 17 * 60 },
                ],
                SpecialDates =
                [
                    new BranchSpecialDate { Id = specialDateId, BranchId = branchId, Date = new DateOnly(2026, 12, 25), Name = "Christmas", IsClosed = true },
                ],
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var schedule = new List<BranchScheduleInput>
        {
            new("Monday", true, "09:00", "16:00"),
            new("Tuesday", true, "09:00", "16:00"),
            new("Wednesday", true, "09:00", "16:00"),
            new("Thursday", true, "09:00", "16:00"),
            new("Friday", true, "09:00", "16:00"),
            new("Saturday", false, null, null),
            new("Sunday", false, null, null),
        };
        var specialDates = new List<BranchSpecialDateInput>
        {
            new("2026-12-25", "Christmas", true, null, null),
            new("2026-12-26", "Synthetic closure", true, null, null),
        };
        var input = new BranchInput("Existing", "EX", null, "Region", "District", null, 1, null, false, schedule, specialDates);
        var response = await client.PutAsJsonAsync($"/api/settings/branches/{branchId}", input);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var branch = await db.Branches
                .Include(item => item.WeeklySchedule)
                .Include(item => item.SpecialDates)
                .SingleAsync(item => item.Id == branchId);
            Assert.Contains(mondayId, branch.WeeklySchedule.Select(row => row.Id));
            Assert.Contains(specialDateId, branch.SpecialDates.Select(row => row.Id));
            Assert.Equal(2, branch.SpecialDates.Count);
            Assert.Contains(branch.SpecialDates, row => row.Date == new DateOnly(2026, 12, 26) && row.Name == "Synthetic closure");
            Assert.Equal(9 * 60, branch.WeeklySchedule.Single(row => row.Day == DayOfWeek.Monday).OpenMinute);
        }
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

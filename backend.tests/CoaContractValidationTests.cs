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
using Aimscams.Enterprise.Api.Accounting;

namespace Aimscams.Enterprise.Api.Tests;

public class CoaContractValidationTests
{
    [Fact]
    public async Task Valid_disbursement_ledgers_pass()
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
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.accounting.view" });
            db.CoaLedgers.Add(new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = Guid.NewGuid(), Code = "1201", Name = "ASSET LOAN", IsActive = true });
            db.CoaLedgers.Add(new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = Guid.NewGuid(), Code = "1002", Name = "Cash on Hand", IsActive = true });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            ledgerCodes = new[] { "1201", "1002" },
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Disbursement_without_loan_receivable_fails()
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
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.accounting.view" });
            db.CoaLedgers.Add(new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = Guid.NewGuid(), Code = "1002", Name = "Cash on Hand", IsActive = true });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            ledgerCodes = new[] { "1002" },
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Interest_accrual_requires_interest_receivable()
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
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.accounting.view" });
            db.CoaLedgers.Add(new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = Guid.NewGuid(), Code = "1505", Name = "Interest Receivable", IsActive = true });
            db.CoaLedgers.Add(new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = Guid.NewGuid(), Code = "4001", Name = "Interest Income", IsActive = true });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "INTEREST_ACCRUAL",
            ledgerCodes = new[] { "1505", "4001" },
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Inactive_ledger_is_rejected()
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
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "settings.accounting.view" });
            db.CoaLedgers.Add(new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = Guid.NewGuid(), Code = "1201", Name = "ASSET LOAN", IsActive = false });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            ledgerCodes = new[] { "1201", "1002" },
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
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

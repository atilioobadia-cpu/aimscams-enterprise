using System.Net;
using System.Net.Http.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public class TrackBTests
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
                    context.User = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity(
                        [new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, id.ToString()), new System.Security.Claims.Claim("amr", "mfa")], "synthetic"));
                }
                await nextMiddleware();
            });
            next(app);
        };
    }

    private static async Task<(Guid userId, Guid institutionId, Guid branchId)> SeedAsync(WebApplicationFactory<Program> app, string[] permissions)
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var role = Guid.NewGuid();
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
        foreach (var p in permissions)
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = p });
        db.Branches.Add(new Branch { Id = branch, InstitutionId = institution, Name = "Main", Code = "MAIN", Region = "R", IsDefault = true, IsActive = true });
        await db.SaveChangesAsync();
        return (userId, institution, branch);
    }

    [Fact]
    public async Task GuarantorExposure_Endpoints()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch) = await SeedAsync(app, new[] { "loans.view", "loans.edit", "reports.view" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        // create a loan account
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branch,
            AccountNumber = "L1",
            ClientId = Guid.NewGuid(),
            MemberName = "M",
            ProductId = Guid.NewGuid(),
            ProductName = "P",
            LoanOfficerId = userId,
            LoanOfficerName = "O",
            Status = "ACTIVE",
            DisbursedPrincipalMinorUnits = 100000,
            RepaidPrincipalMinorUnits = 0,
            CreatedAt = DateTimeOffset.UtcNow
        };
        using (var scope = app.Services.CreateScope())
        {
            var dbctx = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            dbctx.LoanAccounts.Add(loan);
            await dbctx.SaveChangesAsync();
        }

        var addResp = await client.PostAsync($"/api/access/loan-accounts/{loan.Id}/guarantors?guarantorClientId={Guid.NewGuid()}&amountMinorUnits=50000", null);
        Assert.Equal(HttpStatusCode.Created, addResp.StatusCode);

        var listResp = await client.GetAsync($"/api/access/loan-accounts/{loan.Id}/guarantors");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        var list = await listResp.Content.ReadFromJsonAsync<List<LoanGuarantor>>();
        Assert.NotNull(list);
        Assert.Single(list!);

        var aggResp = await client.GetAsync("/api/reports/guarantor-exposure");
        Assert.Equal(HttpStatusCode.OK, aggResp.StatusCode);
    }

    [Fact]
    public async Task MemberChurn_Endpoint()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch) = await SeedAsync(app, new[] { "reports.view" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        using (var scope = app.Services.CreateScope())
        {
            var dbctx = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            dbctx.Clients.Add(new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, FullName = "A", ReferenceNo = "1", Status = "ACTIVE", JoinedAt = DateTimeOffset.UtcNow });
            dbctx.Clients.Add(new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, FullName = "B", ReferenceNo = "2", Status = "EXITED", ExitedAt = DateTimeOffset.UtcNow, ExitReason = "Left", JoinedAt = DateTimeOffset.UtcNow.AddDays(-10) });
            await dbctx.SaveChangesAsync();
        }

        var resp = await client.GetAsync("/api/reports/member-churn");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var summary = await resp.Content.ReadFromJsonAsync<MemberChurnSummary>();
        Assert.NotNull(summary);
        Assert.Equal(2, summary!.TotalMembers);
        Assert.Equal(1, summary.ActiveMembers);
        Assert.Equal(1, summary.ExitedMembers);
    }

    [Fact]
    public async Task EarlySettlementQuote_Endpoint()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch) = await SeedAsync(app, new[] { "loans.view" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branch,
            AccountNumber = "L2",
            ClientId = Guid.NewGuid(),
            MemberName = "M",
            ProductId = Guid.NewGuid(),
            ProductName = "P",
            LoanOfficerId = userId,
            LoanOfficerName = "O",
            Status = "ACTIVE",
            DisbursedPrincipalMinorUnits = 200000,
            RepaidPrincipalMinorUnits = 50000,
            AccruedInterestMinorUnits = 1000,
            CreatedAt = DateTimeOffset.UtcNow
        };
        using (var scope = app.Services.CreateScope())
        {
            var dbctx = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            dbctx.LoanAccounts.Add(loan);
            await dbctx.SaveChangesAsync();
        }

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var resp = await client.GetAsync($"/api/transactions/loan-early-settlement-quote?loanAccountId={loan.Id}&valueDate={today:yyyy-MM-dd}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var q = await resp.Content.ReadFromJsonAsync<Dictionary<string, object>>();
        Assert.NotNull(q);
    }

    [Fact]
    public async Task GuarantorExposure_Unauthenticated_Rejected()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/reports/guarantor-exposure")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/reports/member-churn")).StatusCode);
    }
}

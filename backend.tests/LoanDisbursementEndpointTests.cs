using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanDisbursementEndpointTests
{
    private const string Url = "/api/reports/loan-disbursements?from=2026-01-01&to=2026-01-31";

    [Fact]
    public async Task Standing_instruction_execution_returns_zero_when_no_instruction_is_executable()
    {
        await using var app = CreateApp();
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        var instructionId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "EXECUTOR" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = "loans.edit" });
            db.LoanAccounts.Add(new LoanAccount
            {
                Id = loanId,
                InstitutionId = institution,
                BranchId = branchId,
                Status = "ACTIVE"
            });
            db.StandingInstructions.Add(new StandingInstruction
            {
                Id = instructionId,
                InstitutionId = institution,
                LoanAccountId = loanId,
                BranchId = branchId,
                Status = "Active"
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        var url = $"/api/access/loan-accounts/{loanId}/standing-instructions/execute";
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync(url, null)).StatusCode);
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var execution = await client.PostAsync(url, null);
        Assert.Equal(HttpStatusCode.OK, execution.StatusCode);
        var result = await execution.Content.ReadFromJsonAsync<Dictionary<string, int>>();
        Assert.NotNull(result);
        Assert.Equal(0, result["submitted"]);
        using var verificationScope = app.Services.CreateScope();
        var stored = await verificationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>()
            .StandingInstructions.SingleAsync(si => si.Id == instructionId);
        Assert.Equal(0, stored.ExecutionCount);
        Assert.Null(stored.LastExecutedAt);
    }

    [Fact]
    public async Task Standing_instruction_execution_rejects_a_loan_outside_the_users_branch_scope()
    {
        await using var app = CreateApp();
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var allowedBranchId = Guid.NewGuid();
        var loanBranchId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institutionId, NormalizedUserName = "BRANCHLIMITED" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = roleId,
                InstitutionId = institutionId,
                BranchId = allowedBranchId,
                Permission = "loans.edit"
            });
            db.LoanAccounts.Add(new LoanAccount
            {
                Id = loanId,
                InstitutionId = institutionId,
                BranchId = loanBranchId,
                Status = "ACTIVE"
            });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsync(
            $"/api/access/loan-accounts/{loanId}/standing-instructions/execute", null);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Tranche_endpoint_cannot_mark_a_planning_record_as_disbursed()
    {
        await using var app = CreateApp();
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institutionId, NormalizedUserName = "TRANCHE" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = roleId,
                InstitutionId = institutionId,
                InstitutionWide = true,
                Permission = "loans.edit"
            });
            db.LoanAccounts.Add(new LoanAccount
            {
                Id = loanId,
                InstitutionId = institutionId,
                BranchId = branchId,
                Status = "APPROVED",
                LoanAmount = 1000m,
                EnableMultipleDisbursements = true
            });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        var response = await client.PostAsJsonAsync($"/api/access/loan-accounts/{loanId}/disbursements", new LoanDisbursementDetail
        {
            ExpectedDisbursementDate = new DateOnly(2026, 12, 20),
            PrincipalMinorUnits = 25_000,
            Status = "Disbursed",
            ActualDisbursementDate = new DateOnly(2026, 12, 14)
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var verificationScope = app.Services.CreateScope();
        var dbAfter = verificationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Empty(await dbAfter.LoanDisbursementDetails.ToListAsync());
        var unchangedLoan = await dbAfter.LoanAccounts.SingleAsync(item => item.Id == loanId);
        Assert.Equal(0, unchangedLoan.DisbursedPrincipalMinorUnits);
        Assert.Equal(0m, unchangedLoan.Balance);
        Assert.Equal("APPROVED", unchangedLoan.Status);
    }

    [Fact]
    public async Task Requires_authentication_and_both_permissions()
    {
        await using var app = CreateApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(Url)).StatusCode);
        client.DefaultRequestHeaders.Add("X-Test-User", Guid.NewGuid().ToString());
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(Url)).StatusCode);
    }

    [Theory]
    [InlineData("reports.view")]
    [InlineData(TransactionPermissions.View)]
    public async Task Rejects_a_user_with_only_one_required_permission(string permission)
    {
        await using var app = CreateApp();
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "LIMITED" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = permission });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(Url)).StatusCode);
    }

    [Fact]
    public async Task Returns_only_branches_granted_by_both_permissions()
    {
        await using var app = CreateApp();
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        var allowed = Guid.NewGuid();
        var reportOnly = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "REPORT" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
            foreach (var (branch, permission) in new[] {
                (allowed, "reports.view"), (allowed, TransactionPermissions.View), (reportOnly, "reports.view") })
                db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, BranchId = branch, Permission = permission });
            foreach (var branch in new[] { allowed, reportOnly })
                db.FinancialTransactions.Add(new FinancialTransaction { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, Number = branch.ToString(), LoanAccountId = Guid.NewGuid(), LoanOperation = "DISBURSEMENT", LoanPrincipalMinorUnits = 9007199254740993, Currency = "TZS", ValueDate = new DateOnly(2026, 1, 10), Status = TransactionStatus.Posted });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync(Url);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var json = await response.Content.ReadFromJsonAsync<System.Text.Json.JsonElement>();
        Assert.Equal(1, json.GetProperty("rows").GetArrayLength());
        Assert.Equal(allowed.ToString(), json.GetProperty("rows")[0].GetProperty("transactionNumber").GetString());
        Assert.Equal("9007199254740993", json.GetProperty("rows")[0].GetProperty("principalMinorUnits").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync(Url + "&pageSize=501")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/reports/loan-disbursements?from=2026-01-01")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/reports/loan-disbursements?from=2026-02-01&to=2026-01-01")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync(Url + "&page=0")).StatusCode);
    }

    private static WebApplicationFactory<Program> CreateApp()
    {
        var database = Guid.NewGuid().ToString();
        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
            services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
            services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
        }));
    }

    private sealed class SyntheticIdentityFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.UseRouting();
            app.Use(async (context, nextMiddleware) =>
            {
                if (Guid.TryParse(context.Request.Headers["X-Test-User"], out var id))
                    context.User = new ClaimsPrincipal(new ClaimsIdentity(
                        [new Claim(ClaimTypes.NameIdentifier, id.ToString()), new Claim("amr", "mfa")], "synthetic"));
                await nextMiddleware();
            });
            next(app);
        };
    }
}

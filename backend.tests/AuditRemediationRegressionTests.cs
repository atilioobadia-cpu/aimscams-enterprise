using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Security;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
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
using Microsoft.Extensions.Logging.Abstractions;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class AuditRemediationRegressionTests
{
    private static WebApplicationFactory<Program> CreateApp(string database) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("EmailChallenge:VerifierKey", Convert.ToBase64String(Enumerable.Repeat((byte)7, 32).ToArray()));
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
                services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
            });
        });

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
    public async Task Cross_branch_member_balance_aml_and_lifecycle_are_denied()
    {
        var dbName = Guid.NewGuid().ToString();
        await using var app = CreateApp(dbName);
        var institution = Guid.NewGuid();
        var allowedBranch = Guid.NewGuid();
        var foreignBranch = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var foreignClientId = Guid.NewGuid();

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Branches.AddRange(
                new Branch { Id = allowedBranch, InstitutionId = institution, Name = "Branch A", Code = "A", Region = "R1", IsActive = true },
                new Branch { Id = foreignBranch, InstitutionId = institution, Name = "Branch B", Code = "B", Region = "R2", IsActive = true });
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, HasAccessToAllBranches = false, NormalizedUserName = "BRANCHUSER" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
            db.UserBranchAccesses.Add(new UserBranchAccess { Id = Guid.NewGuid(), InstitutionId = institution, UserId = userId, BranchId = allowedBranch });
            foreach (var perm in new[] { "clients.view", "clients.edit", "clients.create" })
            {
                db.RoleAccessGrants.Add(new RoleAccessGrant
                {
                    Id = Guid.NewGuid(),
                    RoleId = roleId,
                    InstitutionId = institution,
                    BranchId = allowedBranch,
                    InstitutionWide = false,
                    Permission = perm
                });
            }
            db.Clients.Add(new Client
            {
                Id = foreignClientId,
                InstitutionId = institution,
                BranchId = foreignBranch,
                FullName = "Other Branch Member",
                ReferenceNo = "REF-FOREIGN-1",
                Status = "ACTIVE",
                KycStatus = "PENDING"
            });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/members/{foreignClientId}/balance")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/clients/{foreignClientId}/aml-screening")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync($"/api/clients/{foreignClientId}/suspend", "test")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsync($"/api/clients/{foreignClientId}/kyc/approve", null)).StatusCode);

        var bulkResp = await client.PostAsJsonAsync("/api/clients/bulk", new[]
        {
            new { FullName = "Unauthorized Branch Client", BranchId = foreignBranch, ReferenceNo = "BULK-1" }
        });
        Assert.Equal(HttpStatusCode.OK, bulkResp.StatusCode);
        var bulkBody = await bulkResp.Content.ReadAsStringAsync();
        Assert.Contains("\"created\":0", bulkBody);
        Assert.Contains("\"failed\":1", bulkBody);
    }

    [Fact]
    public async Task Password_reset_start_does_not_enumerate_unknown_emails()
    {
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.PostAsJsonAsync("/api/auth/password-reset/start", new { email = "nonexistent-audit@example.invalid" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"accepted\":true", body);
        using var doc = System.Text.Json.JsonDocument.Parse(body);
        var challengeId = doc.RootElement.GetProperty("challengeId").GetString();
        Assert.True(Guid.TryParse(challengeId, out var parsed) && parsed != Guid.Empty);
    }

    [Fact]
    public async Task Admin_ip_binding_uses_rightmost_untrusted_hop_and_blocks_spoofed_xff()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Security:AdminIpAllowList:0"] = "10.0.0.5",
            ["Security:TrustedProxies:0"] = "127.0.0.1"
        }).Build();

        var passed = false;
        var middleware = new AdminIpBindingMiddleware(
            _ => { passed = true; return Task.CompletedTask; },
            config,
            NullLogger<AdminIpBindingMiddleware>.Instance);

        var context = new DefaultHttpContext();
        context.Request.Path = "/api/settings/roles";
        context.Connection.RemoteIpAddress = IPAddress.Parse("127.0.0.1");
        // Attacker injects an allow-listed IP on the left while proxy appends attacker's real IP on the right.
        context.Request.Headers["X-Forwarded-For"] = "10.0.0.5, 203.0.113.42";

        await middleware.InvokeAsync(context);

        Assert.False(passed);
        Assert.Equal(StatusCodes.Status403Forbidden, context.Response.StatusCode);
    }

    [Fact]
    public async Task Risk_classification_includes_loans_over_150_days_and_respects_branch_scope()
    {
        var institution = Guid.NewGuid();
        var allowedBranch = Guid.NewGuid();
        var otherBranch = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);

        db.LoanAccounts.AddRange(
            new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = allowedBranch,
                AccountNumber = "LN-240",
                OverdueDays = 240,
                DisbursedPrincipalMinorUnits = 100_000,
                RepaidPrincipalMinorUnits = 0,
            },
            new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = otherBranch,
                AccountNumber = "LN-OTHER",
                OverdueDays = 240,
                DisbursedPrincipalMinorUnits = 500_000,
                RepaidPrincipalMinorUnits = 0,
            });
        await db.SaveChangesAsync();

        var scope = new BranchScope(institution, Guid.NewGuid(), false, [allowedBranch]);
        var report = await new RiskClassificationOfAssetsReportService(db).GetAsync(scope, CancellationToken.None);

        var loss = Assert.Single(report.Lines, line => line.Category.StartsWith("Loss", StringComparison.Ordinal));
        Assert.Equal(1, loss.LoanCount);
        Assert.Equal(100_000, loss.TotalAmountMinorUnits);
        Assert.Equal(100_000, loss.ProvisionAmountMinorUnits);
    }

    [Fact]
    public async Task Loan_disbursement_report_uses_posted_disbursements_and_resolves_names()
    {
        var institution = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var otherBranchId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var policyId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var undisbursedLoanId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);

        db.Branches.AddRange(
            new Branch { Id = branchId, InstitutionId = institution, Name = "Arusha Main", Code = "ARU", Region = "Arusha", IsActive = true },
            new Branch { Id = otherBranchId, InstitutionId = institution, Name = "Dodoma", Code = "DOD", Region = "Dodoma", IsActive = true });
        db.MembershipPolicies.Add(new MembershipPolicy { Id = policyId, InstitutionId = institution, Name = "Individual Standard", MemberType = "Individual", Status = "Active" });
        db.Clients.Add(new Client { Id = clientId, InstitutionId = institution, BranchId = branchId, MembershipPolicyId = policyId, FullName = "Amina Juma", ReferenceNo = "MEM-001", NationalId = "19900101-00001-00001-01" });
        db.LoanAccounts.AddRange(
            new LoanAccount { Id = loanId, InstitutionId = institution, BranchId = branchId, ClientId = clientId, AccountNumber = "LN-100", MemberName = "Amina Juma", ProductName = "Biashara", LoanOfficerName = "Officer One", Tenure = 6, TenureUnit = "Months", DisbursedPrincipalMinorUnits = 500_000 },
            new LoanAccount { Id = undisbursedLoanId, InstitutionId = institution, BranchId = branchId, ClientId = clientId, AccountNumber = "LN-NEW", Status = "NEW", DisbursedPrincipalMinorUnits = 0 });
        db.FinancialTransactions.AddRange(
            new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = branchId,
                Number = "TX-DISB-001",
                LoanAccountId = loanId,
                LoanOperation = "DISBURSEMENT",
                AmountMinorUnits = 500_000,
                LoanPrincipalMinorUnits = 500_000,
                LoanManagementFeeMinorUnits = 25_000,
                ValueDate = new DateOnly(2026, 5, 10),
                Status = TransactionStatus.Posted,
                PostedAt = DateTimeOffset.UtcNow,
            },
            new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = otherBranchId,
                Number = "TX-DISB-OTHER",
                LoanAccountId = loanId,
                LoanOperation = "DISBURSEMENT",
                AmountMinorUnits = 200_000,
                LoanPrincipalMinorUnits = 200_000,
                ValueDate = new DateOnly(2026, 5, 10),
                Status = TransactionStatus.Posted,
                PostedAt = DateTimeOffset.UtcNow,
            });
        await db.SaveChangesAsync();

        var scope = new BranchScope(institution, Guid.NewGuid(), false, [branchId]);
        var report = await new LoanDisbursementReportService(db).GetAsync(scope, CancellationToken.None);

        var line = Assert.Single(report.Lines);
        Assert.Equal("2026-05-10", line.DisbursementDate);
        Assert.Equal("TX-DISB-001", line.TransactionNumber);
        Assert.Equal("Arusha Main", line.Branch);
        Assert.Equal("Arusha", line.Region);
        Assert.Equal("Individual Standard", line.MembershipPolicy);
        Assert.Equal(500_000, line.TotalLoanAmountMinorUnits);
        Assert.Equal(25_000, line.ChargesMinorUnits);
        Assert.Equal(475_000, line.TotalDisbursementAmountMinorUnits);
    }
}

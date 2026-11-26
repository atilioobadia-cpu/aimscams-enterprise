using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public class CatalogAndSavingsEndpointTests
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

    private static async Task SeedUser(
        IServiceScope scope,
        Guid userId,
        Guid institutionId,
        params string[] permissions)
    {
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var roleId = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institutionId, NormalizedUserName = "TEST" });
        db.UserRoles.Add(new Microsoft.AspNetCore.Identity.IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        foreach (var permission in permissions)
        {
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = roleId,
                InstitutionId = institutionId,
                InstitutionWide = true,
                Permission = permission,
            });
        }
        await db.SaveChangesAsync();
    }

    private static async Task<Guid> SeedMembershipPolicy(IServiceScope scope, Guid institutionId)
    {
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var policyId = Guid.NewGuid();
        db.MembershipPolicies.Add(new MembershipPolicy
        {
            Id = policyId,
            InstitutionId = institutionId,
            Code = "TEST-INDIVIDUAL",
            Name = "Test individual policy",
            Status = "Approved",
            MemberType = "Individual",
        });
        await db.SaveChangesAsync();
        return policyId;
    }

    [Fact]
    public async Task Client_create_requires_edit_grant_and_persists_in_institution_scope()
    {
        var viewOnlyUserId = Guid.NewGuid();
        var editorUserId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid policyId;
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, viewOnlyUserId, institutionId, "clients.view");
            await SeedUser(scope, editorUserId, institutionId, "clients.view", "clients.edit");
            policyId = await SeedMembershipPolicy(scope, institutionId);
        }

        using var viewOnlyClient = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        viewOnlyClient.DefaultRequestHeaders.Add("X-Test-User", viewOnlyUserId.ToString());
        var forbidden = await viewOnlyClient.PostAsJsonAsync("/api/clients", new Client
        {
            ReferenceNo = "TEST-VIEW-ONLY",
            FullName = "View only user",
        });
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);

        using var editorClient = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        editorClient.DefaultRequestHeaders.Add("X-Test-User", editorUserId.ToString());
        var created = await editorClient.PostAsJsonAsync("/api/clients", new Client
        {
            ReferenceNo = "TEST-CLIENT-001",
            FullName = "Synthetic test client",
            MembershipPolicyId = policyId,
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var saved = await created.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(saved);
        Assert.Equal(institutionId, saved.InstitutionId);
        Assert.Equal("TEST-CLIENT-001", saved.ReferenceNo);
        var persisted = await editorClient.GetFromJsonAsync<List<Client>>("/api/clients");
        Assert.NotNull(persisted);
        Assert.Contains(persisted, client => client.Id == saved.Id);
    }

    [Fact]
    public async Task Registered_client_flows_through_loan_application_approval_and_supported_reports()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid policyId;
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId,
                "clients.view", "clients.edit", "loans.view", "loans.create", "loans.approve", "dashboard.members.view");
            policyId = await SeedMembershipPolicy(scope, institutionId);
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var registration = await client.PostAsJsonAsync("/api/clients", new Client
        {
            ReferenceNo = "FLOW-CLIENT-001",
            FullName = "Synthetic workflow client",
            MembershipPolicyId = policyId,
        });
        Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        var member = await registration.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(member);

        var applicationResponse = await client.PostAsJsonAsync("/api/access/loan-applications", new LoanApplication
        {
            ClientId = member.Id,
            MemberName = member.FullName,
            ProductName = "Workflow test product",
            PrincipalAmount = 100_000,
            Tenure = 6,
        });
        Assert.Equal(HttpStatusCode.Created, applicationResponse.StatusCode);
        var application = await applicationResponse.Content.ReadFromJsonAsync<LoanApplication>();
        Assert.NotNull(application);
        Assert.Equal(institutionId, application.InstitutionId);

        var approval = await client.PostAsync($"/api/access/loan-applications/{application.Id}/approve", content: null);
        Assert.Equal(HttpStatusCode.NoContent, approval.StatusCode);
        var savedApplication = await client.GetFromJsonAsync<LoanApplication>($"/api/access/loan-applications/{application.Id}");
        Assert.NotNull(savedApplication);
        Assert.Equal("Approved", savedApplication.Status);

        var clientReportRows = await client.GetFromJsonAsync<List<Client>>("/api/clients");
        var applicationReportRows = await client.GetFromJsonAsync<List<LoanApplication>>("/api/access/loan-applications");
        Assert.NotNull(clientReportRows);
        Assert.NotNull(applicationReportRows);
        Assert.Contains(clientReportRows, row => row.Id == member.Id);
        Assert.Contains(applicationReportRows, row => row.Id == application.Id && row.Status == "Approved");

        // This workflow verifies registration, application approval, and supported report sources.
        // It intentionally stops before disbursement because no posting/ledger lifecycle exists yet.
        using var dashboard = await client.GetAsync("/api/dashboard/reports");
        Assert.Equal(HttpStatusCode.OK, dashboard.StatusCode);
        using var dashboardPayload = System.Text.Json.JsonDocument.Parse(await dashboard.Content.ReadAsStringAsync());
        Assert.Equal("1", dashboardPayload.RootElement
            .GetProperty("metrics")
            .GetProperty("totalMembers")
            .GetProperty("value")
            .GetString());
    }

    [Fact]
    public async Task Savings_accounts_are_isolated_by_institution()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "savings.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.SavingsAccounts.AddRange(
                new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = institution, AccountNumber = "SAV-001" },
                new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = otherInstitution, AccountNumber = "SAV-999" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/access/savings-accounts");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var accounts = await response.Content.ReadFromJsonAsync<List<SavingsAccount>>();
        Assert.NotNull(accounts);
        Assert.Single(accounts);
        Assert.Equal("SAV-001", accounts[0].AccountNumber);
    }

    [Fact]
    public async Task Loan_application_detail_rejects_another_institution()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var otherApplication = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "loans.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanApplications.Add(new LoanApplication
            {
                Id = otherApplication,
                InstitutionId = otherInstitution,
                ClientId = Guid.NewGuid(),
                ProductName = "Other",
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync($"/api/access/loan-applications/{otherApplication}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Catalog_endpoints_persist_and_isolate_synthetic_records()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution,
                "settings.product.view", "settings.product.create", "settings.product.edit");
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var loanResponse = await client.PostAsJsonAsync("/api/settings/loan-products",
            new LoanProduct { Name = "Synthetic loan", LoanType = "Group" });
        var savingsResponse = await client.PostAsJsonAsync("/api/settings/savings-products",
            new SavingsProduct { Name = "Synthetic savings", Type = "Savings" });
        var rateResponse = await client.PostAsJsonAsync("/api/settings/interest-rates",
            new InterestRate
            {
                Name = "Synthetic rate",
                FrequencyType = "Monthly",
                Frequency = 1,
                StartDate = DateTimeOffset.UtcNow,
                EndDate = DateTimeOffset.UtcNow.AddMonths(12),
            });

        Assert.Equal(HttpStatusCode.Created, loanResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Created, savingsResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Created, rateResponse.StatusCode);

        var loans = await client.GetFromJsonAsync<List<LoanProduct>>("/api/settings/loan-products");
        var savings = await client.GetFromJsonAsync<List<SavingsProduct>>("/api/settings/savings-products");
        var rates = await client.GetFromJsonAsync<List<InterestRate>>("/api/settings/interest-rates");

        Assert.NotNull(loans);
        Assert.NotNull(savings);
        Assert.NotNull(rates);
        Assert.Contains(loans, product => product.Name == "Synthetic loan" && product.InstitutionId == institution);
        Assert.Contains(savings, product => product.Name == "Synthetic savings" && product.InstitutionId == institution);
        Assert.Contains(rates, rate => rate.Name == "Synthetic rate" && rate.InstitutionId == institution);
    }

    [Fact]
    public async Task Savings_account_create_requires_grant()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "savings.view");
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsJsonAsync("/api/access/savings-accounts",
            new SavingsAccount { AccountNumber = "SAV-BLOCKED" });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}

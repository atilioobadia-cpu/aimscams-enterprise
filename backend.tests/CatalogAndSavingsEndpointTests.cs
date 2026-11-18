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

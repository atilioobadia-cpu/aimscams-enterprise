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
            new SavingsProduct
            {
                Name = "Synthetic savings",
                Type = "Savings",
                AccountName = "Synthetic savings control",
                GeneralLedgerCode = "Synthetic-2000"
            });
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
    public async Task Savings_product_configuration_round_trips_with_generated_number()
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

        var createdResponse = await client.PostAsJsonAsync("/api/settings/savings-products", new
        {
            name = "Synthetic savings configured",
            type = "Savings",
            accountNumber = "CLIENT-SUPPLIED",
            accountName = "Synthetic savings control",
            generalLedgerCode = "SYN-2000",
            interestPayoutAccountName = "Synthetic interest payout",
            interestPayoutGeneralLedgerCode = "SYN-5100",
            addChargesOnTransfer = true,
            charges = new[]
            {
                new
                {
                    transactionType = "Contribution",
                    chargeName = "INSURANCE",
                    occurance = "EveryTransaction",
                    chargeFeeType = "Fixed",
                    componentType = "Fixed",
                    value = "25"
                },
                new
                {
                    transactionType = "PayOut",
                    chargeName = "LOAN PENALTY",
                    occurance = "FirstTransaction",
                    chargeFeeType = "Percentage",
                    componentType = "Expression",
                    value = "1.5"
                }
            }
        });

        Assert.Equal(HttpStatusCode.Created, createdResponse.StatusCode);
        var created = await createdResponse.Content.ReadFromJsonAsync<SavingsProduct>();
        Assert.NotNull(created);
        Assert.StartsWith(NumberSequenceService.SavingsProductPrefix, created.AccountNumber ?? "");
        Assert.Equal(10, (created.AccountNumber ?? "").Length);
        Assert.NotEqual("CLIENT-SUPPLIED", created.AccountNumber);
        Assert.Equal("Synthetic savings control", created.AccountName);
        Assert.Equal("SYN-2000", created.GeneralLedgerCode);
        Assert.Equal("SYN-5100", created.InterestPayoutGeneralLedgerCode);
        Assert.True(created.AddChargesOnTransfer);
        Assert.Equal(2, created.Charges.Count);
        Assert.Equal("INSURANCE", created.Charges[0].ChargeName);
        Assert.Equal("EveryTransaction", created.Charges[0].Occurance);
        Assert.Equal("25", created.Charges[0].Value);
        Assert.Equal("LOAN PENALTY", created.Charges[1].ChargeName);
        Assert.Equal("FirstTransaction", created.Charges[1].Occurance);
        Assert.Equal("1.5", created.Charges[1].Value);

        var updateResponse = await client.PutAsJsonAsync($"/api/settings/savings-products/{created.Id}", new
        {
            name = "Synthetic savings configured",
            type = "Savings",
            accountName = "Synthetic savings control",
            generalLedgerCode = "SYN-2100",
            addChargesOnTransfer = true,
            charges = new[]
            {
                new
                {
                    transactionType = "PayOut",
                    chargeName = "LOAN PENALTY",
                    occurance = "FirstTransaction",
                    chargeFeeType = "Percentage",
                    componentType = "Expression",
                    value = "1.5"
                },
                new
                {
                    transactionType = "Contribution",
                    chargeName = "LOAN MANAGEMENT FEE",
                    occurance = "EveryTransaction",
                    chargeFeeType = "Fixed",
                    componentType = "Fixed",
                    value = "9"
                }
            }
        });
        Assert.Equal(HttpStatusCode.NoContent, updateResponse.StatusCode);

        var fetched = await client.GetFromJsonAsync<SavingsProduct>($"/api/settings/savings-products/{created.Id}");
        Assert.NotNull(fetched);
        Assert.Equal(created.AccountNumber, fetched.AccountNumber);
        Assert.Equal("SYN-2100", fetched.GeneralLedgerCode);
        Assert.Equal(2, fetched.Charges.Count);
        Assert.Equal("PayOut", fetched.Charges[0].TransactionType);
        Assert.Equal("Percentage", fetched.Charges[0].ChargeFeeType);
        Assert.Equal("1.5", fetched.Charges[0].Value);
        Assert.Equal("Contribution", fetched.Charges[1].TransactionType);
        Assert.Equal("Fixed", fetched.Charges[1].ChargeFeeType);
        Assert.Equal("9", fetched.Charges[1].Value);

        var secondResponse = await client.PostAsJsonAsync("/api/settings/savings-products", new
        {
            name = "Second synthetic savings",
            type = "Savings",
            accountName = "Synthetic savings control",
            generalLedgerCode = "SYN-2001"
        });
        Assert.Equal(HttpStatusCode.Created, secondResponse.StatusCode);
        var second = await secondResponse.Content.ReadFromJsonAsync<SavingsProduct>();
        Assert.NotNull(second);
        Assert.Equal("9200000002", second.AccountNumber);

        var list = await client.GetFromJsonAsync<List<SavingsProduct>>("/api/settings/savings-products");
        Assert.NotNull(list);
        Assert.Contains(list, product => product.Name == "Synthetic savings configured" &&
            product.GeneralLedgerCode == "SYN-2100" && product.AccountNumber == created.AccountNumber);

        var invalidResponse = await client.PostAsJsonAsync("/api/settings/savings-products", new
        {
            name = "Invalid synthetic savings",
            type = "Savings",
            accountName = "",
            generalLedgerCode = ""
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidResponse.StatusCode);
    }

    [Fact]
    public async Task Client_and_savings_account_numbers_are_generated_and_read_only()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid policyId;
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution,
                "clients.view", "clients.edit", "savings.view", "savings.create");
            policyId = await SeedMembershipPolicy(scope, institution);
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var firstClientResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            MemberNo = "CLIENT-SUPPLIED",
            ReferenceNo = "SYN-REF-1",
            FullName = "Synthetic Member One",
            ClientType = "INDIVIDUAL",
            MembershipPolicyId = policyId
        });
        Assert.Equal(HttpStatusCode.Created, firstClientResponse.StatusCode);
        var firstClient = await firstClientResponse.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(firstClient);
        Assert.Equal("9000000001", firstClient.MemberNo);
        Assert.NotEqual("CLIENT-SUPPLIED", firstClient.MemberNo);
        var persistedClients = await client.GetFromJsonAsync<List<Client>>("/api/clients");
        Assert.NotNull(persistedClients);
        Assert.Contains(persistedClients, item => item.Id == firstClient.Id && item.MemberNo == "9000000001");

        var secondClientResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            ReferenceNo = "SYN-REF-2",
            FullName = "Synthetic Member Two",
            ClientType = "INDIVIDUAL",
            MembershipPolicyId = policyId
        });
        Assert.Equal(HttpStatusCode.Created, secondClientResponse.StatusCode);
        var secondClient = await secondClientResponse.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(secondClient);
        Assert.Equal("9000000002", secondClient.MemberNo);

        var firstAccountResponse = await client.PostAsJsonAsync("/api/access/savings-accounts", new SavingsAccount
        {
            AccountNumber = "CLIENT-SUPPLIED",
            ClientId = firstClient.Id,
            ProductId = Guid.NewGuid(),
            AccountName = "Synthetic savings account",
            Type = "Savings",
            Status = "Active"
        });
        Assert.Equal(HttpStatusCode.Created, firstAccountResponse.StatusCode);
        var firstAccount = await firstAccountResponse.Content.ReadFromJsonAsync<SavingsAccount>();
        Assert.NotNull(firstAccount);
        Assert.Equal("900000000001", firstAccount.AccountNumber);
        Assert.NotEqual("CLIENT-SUPPLIED", firstAccount.AccountNumber);

        var secondAccountResponse = await client.PostAsJsonAsync("/api/access/savings-accounts", new SavingsAccount
        {
            AccountNumber = "",
            ClientId = secondClient.Id,
            ProductId = Guid.NewGuid(),
            AccountName = "Second synthetic savings account",
            Type = "Savings",
            Status = "Active"
        });
        Assert.Equal(HttpStatusCode.Created, secondAccountResponse.StatusCode);
        var secondAccount = await secondAccountResponse.Content.ReadFromJsonAsync<SavingsAccount>();
        Assert.NotNull(secondAccount);
        Assert.Equal("900000000002", secondAccount.AccountNumber);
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

using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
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

public sealed class MembershipPolicyPersistenceEndpointTests
{
    [Fact]
    public async Task Group_configuration_round_trips_through_create_update_and_list()
    {
        var (app, client, institutionId) = await CreateClientAsync();
        await using (app)
        using (client)
        {
            var configuration = new
            {
                groupSettings = new
                {
                    groupType = "Village",
                    minimumNumberOfMembers = 2,
                    maximumNumberOfMembers = 20,
                    minimumNumberOfSignatories = 1,
                    minimumShareRequired = 1000m,
                    allowMemberInMultipleGroups = false
                },
                allowMinors = false,
                enableMandatorySavings = false,
                enableMandatoryShares = false,
                fees = new object[] { new { feeType = "Registration", chargesType = "Fixed", amount = 500m, autoDebit = false, applyToMigratedMembers = false } },
                allowDeactivateOrExit = true,
                enableCreditProductMapping = false
            };
            var body = new
            {
                name = "Group policy",
                code = "GROUP-POLICY",
                description = "Saved configuration test",
                status = "Draft",
                memberType = "Group",
                minNextOfKin = 1,
                maxNextOfKin = 4,
                dormantDays = 365,
                configuration
            };

            var created = await client.PostAsJsonAsync("/api/settings/membership-policies", body);
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
            using var createdDocument = JsonDocument.Parse(await created.Content.ReadAsStringAsync());
            var id = createdDocument.RootElement.GetProperty("id").GetGuid();
            var stored = await client.GetFromJsonAsync<JsonElement[]>("/api/settings/membership-policies");
            Assert.NotNull(stored);
            var listed = Assert.Single(stored);
            Assert.Equal(institutionId, listed.GetProperty("institutionId").GetGuid());
            Assert.Equal("Village", listed.GetProperty("configuration").GetProperty("groupSettings").GetProperty("groupType").GetString());
            Assert.Equal(500m, listed.GetProperty("configuration").GetProperty("fees")[0].GetProperty("amount").GetDecimal());

            var updatedConfiguration = new
            {
                groupSettings = new
                {
                    groupType = "Village",
                    minimumNumberOfMembers = 3,
                    maximumNumberOfMembers = 25,
                    minimumNumberOfSignatories = 2,
                    minimumShareRequired = 1500m,
                    allowMemberInMultipleGroups = true
                },
                allowMinors = true,
                enableMandatorySavings = false,
                enableMandatoryShares = false,
                fees = Array.Empty<object>(),
                allowDeactivateOrExit = false,
                enableCreditProductMapping = true
            };
            var updated = await client.PutAsJsonAsync($"/api/settings/membership-policies/{id}", body with { configuration = updatedConfiguration });
            Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
            var reloaded = await client.GetFromJsonAsync<JsonElement[]>("/api/settings/membership-policies");
            Assert.NotNull(reloaded);
            Assert.Equal(3, Assert.Single(reloaded).GetProperty("configuration").GetProperty("groupSettings").GetProperty("minimumNumberOfMembers").GetInt32());
            Assert.True(Assert.Single(reloaded).GetProperty("configuration").GetProperty("enableCreditProductMapping").GetBoolean());
        }
    }

    [Fact]
    public async Task Mandatory_product_reference_cannot_cross_institution_boundary()
    {
        var (app, client, institutionId) = await CreateClientAsync();
        await using (app)
        using (client)
        {
            var foreignProductId = Guid.NewGuid();
            using (var scope = app.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
                db.SavingsProducts.Add(new SavingsProduct
                {
                    Id = foreignProductId,
                    InstitutionId = Guid.NewGuid(),
                    Name = "Other institution product",
                    Type = "Savings",
                    AccountName = "Foreign",
                    GeneralLedgerCode = "FOREIGN"
                });
                await db.SaveChangesAsync();
            }

            var response = await client.PostAsJsonAsync("/api/settings/membership-policies", new
            {
                name = "Individual policy",
                code = "INDIVIDUAL-POLICY",
                status = "Draft",
                memberType = "Individual",
                minNextOfKin = 1,
                maxNextOfKin = 4,
                dormantDays = 365,
                configuration = new
                {
                    enableMandatorySavings = true,
                    mandatorySavings = new { productId = foreignProductId, amount = 100m },
                    enableMandatoryShares = false,
                    fees = Array.Empty<object>()
                }
            });

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            using var scopeAfter = app.Services.CreateScope();
            var persisted = await scopeAfter.ServiceProvider.GetRequiredService<EnterpriseDbContext>()
                .MembershipPolicies.AsNoTracking().Where(policy => policy.InstitutionId == institutionId).ToListAsync();
            Assert.Empty(persisted);
        }
    }

    [Fact]
    public async Task Approved_credit_policy_rejects_foreign_accounting_ledger_codes()
    {
        var (app, client, institutionId) = await CreateClientAsync();
        await using (app)
        using (client)
        {
            using (var scope = app.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
                var foreignInstitutionId = Guid.NewGuid();
                var groupId = Guid.NewGuid();
                db.CoaGroups.Add(new CoaGroup
                {
                    Id = groupId,
                    InstitutionId = foreignInstitutionId,
                    Name = "Foreign group",
                    Code = "FOREIGN-GROUP",
                    GroupType = "Assets",
                    IsActive = true
                });
                db.CoaLedgers.Add(new CoaLedger
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = foreignInstitutionId,
                    GroupId = groupId,
                    Code = "FOREIGN-LEDGER",
                    Name = "Foreign ledger",
                    IsActive = true
                });
                await db.SaveChangesAsync();
            }

            var content = new
            {
                terms = new { minimumLoanAmount = 1, maximumLoanAmount = 1000, tenurePeriod = "Months", minimumTenure = 1, maximumTenure = 6 },
                interest = new { interestRate = 5, interestRateCalculationMethod = "Reducing balance", periodType = "Month" },
                income = new { configureType = "Accrual", accrualInterestCalculationTerm = "Monthly" },
                loanStages = new object[]
                {
                    new { loanStage = "Application", defaultRole = "Policy Test" },
                    new { loanStage = "KYC & Documentation" },
                    new { loanStage = "Guarantor & Collateral" },
                    new { loanStage = "Eligibility & Credit Verification" },
                    new { loanStage = "Fee & Payments" },
                    new { loanStage = "Sanctions & Approval" },
                    new { loanStage = "Disbursement" }
                },
                accountingSetting = new[]
                {
                    new { accountType = "Loan Portfolio Account", accounts = "FOREIGN-LEDGER", type = "Asset" },
                    new { accountType = "Accrued Account", accounts = "FOREIGN-LEDGER", type = "Asset" },
                    new { accountType = "Income From Interest", accounts = "FOREIGN-LEDGER", type = "Income" },
                    new { accountType = "Expenses Losses Written Off", accounts = "FOREIGN-LEDGER", type = "Expense" },
                    new { accountType = "Overpayment Account", accounts = "FOREIGN-LEDGER", type = "Liability" },
                    new { accountType = "Loan Suspense Account", accounts = "FOREIGN-LEDGER", type = "Asset" }
                }
            };

            var response = await client.PostAsJsonAsync("/api/settings/credit-product-policies", new
            {
                code = "CREDIT-POLICY",
                name = "Credit policy",
                status = "Approved",
                content
            });

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            using var verifyScope = app.Services.CreateScope();
            var policies = await verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>()
                .CreditProductPolicies.AsNoTracking().Where(policy => policy.InstitutionId == institutionId).ToListAsync();
            Assert.Empty(policies);
        }
    }

    private static async Task<(WebApplicationFactory<Program> App, HttpClient Client, Guid InstitutionId)> CreateClientAsync()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var database = Guid.NewGuid().ToString();
        var app = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
            services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
            services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
        }));

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, UserName = "policy-test", NormalizedUserName = "POLICY-TEST", InstitutionId = institutionId });
            db.Roles.Add(new IdentityRole<Guid> { Id = roleId, Name = "Policy Test", NormalizedName = "POLICY TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
            db.RoleAccessGrants.AddRange(new[] { "settings.policy.view", "settings.policy.edit" }.Select(permission => new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = roleId,
                InstitutionId = institutionId,
                InstitutionWide = true,
                Permission = permission
            }));
            await db.SaveChangesAsync();
            var grantReader = scope.ServiceProvider.GetRequiredService<RoleGrantReader>();
            Assert.Single(await grantReader.GetGrantsAsync(userId, "settings.policy.edit", CancellationToken.None));
        }

        var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        return (app, client, institutionId);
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

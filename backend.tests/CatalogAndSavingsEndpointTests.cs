using System.Net;
using System.Net.Http.Json;
using System.Linq;
using System.Security.Claims;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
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
    [Fact]
    public async Task Management_fee_configuration_is_validated_scoped_and_historically_audited()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId, "settings.product.edit", "settings.product.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanProducts.Add(new LoanProduct { Id = productId, InstitutionId = institutionId, Name = "Synthetic product" });
            db.CoaGroups.Add(new CoaGroup { Id = groupId, InstitutionId = institutionId, GroupType = "Income" });
            db.CoaLedgers.Add(new CoaLedger { Id = ledgerId, InstitutionId = institutionId, GroupId = groupId });
            var expenseGroup = new CoaGroup { Id = Guid.NewGuid(), InstitutionId = institutionId, GroupType = "Expense" };
            db.CoaGroups.Add(expenseGroup);
            db.CoaLedgers.Add(new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institutionId, GroupId = expenseGroup.Id });
            var otherInstitutionGroup = new CoaGroup { Id = Guid.NewGuid(), InstitutionId = Guid.NewGuid(), GroupType = "Income" };
            db.CoaGroups.Add(otherInstitutionGroup);
            db.CoaLedgers.Add(new CoaLedger { Id = Guid.NewGuid(), InstitutionId = otherInstitutionGroup.InstitutionId, GroupId = otherInstitutionGroup.Id });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        var ledgers = await client.GetFromJsonAsync<ManagementFeeLedgerOption[]>("/api/settings/management-fee-ledgers");
        Assert.NotNull(ledgers);
        Assert.Single(ledgers);
        Assert.Equal(ledgerId, ledgers[0].Id);
        var endpoint = $"/api/settings/loan-products/{productId}/management-fee";
        using var snapshotScope = app.Services.CreateScope();
        var initialVersion = (await snapshotScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>()
            .LoanProducts.AsNoTracking().SingleAsync(item => item.Id == productId)).UpdatedAt;
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(endpoint,
            new { ratePercent = 101m, ledgerId, expectedUpdatedAt = initialVersion })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(endpoint,
            new { ratePercent = 5m, ledgerId = Guid.NewGuid(), expectedUpdatedAt = initialVersion })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(endpoint,
            new { ratePercent = 5m, ledgerId })).StatusCode);

        var configured = await client.PutAsJsonAsync(endpoint,
            new { ratePercent = 5m, ledgerId, expectedUpdatedAt = initialVersion });
        Assert.Equal(HttpStatusCode.OK, configured.StatusCode);
        var configuredVersion = await configured.Content.ReadFromJsonAsync<ManagementFeeConfigurationResult>();
        Assert.NotNull(configuredVersion);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(endpoint,
            new { ratePercent = 8m, ledgerId, expectedUpdatedAt = initialVersion })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync(endpoint,
            new { ratePercent = (decimal?)null, ledgerId = (Guid?)null, expectedUpdatedAt = configuredVersion.UpdatedAt })).StatusCode);

        using var verify = app.Services.CreateScope();
        var dbVerify = verify.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var product = await dbVerify.LoanProducts.SingleAsync(item => item.Id == productId);
        Assert.Null(product.ManagementFeeRatePercent);
        Assert.Null(product.ManagementFeeLedgerId);
        var history = await dbVerify.ManagementFeeConfigurations
            .Where(item => item.LoanProductId == productId).OrderBy(item => item.OccurredAt).ToListAsync();
        Assert.Equal(2, history.Count);
        Assert.Equal(userId, history[0].ActorUserId);
        Assert.Equal(5m, history[0].NewRatePercent);
        Assert.Equal(ledgerId, history[0].NewLedgerId);
        Assert.Equal(5m, history[1].PreviousRatePercent);
        Assert.Equal(ledgerId, history[1].PreviousLedgerId);
        Assert.Null(history[1].NewRatePercent);
        Assert.Null(history[1].NewLedgerId);
    }

    [Fact]
    public async Task Creating_configured_product_records_fee_configuration_actor()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var interestLedgerId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId, "settings.product.create");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.CoaGroups.Add(new CoaGroup { Id = groupId, InstitutionId = institutionId, GroupType = "Income" });
            db.CoaLedgers.Add(new CoaLedger { Id = ledgerId, InstitutionId = institutionId, GroupId = groupId });
            db.CoaLedgers.Add(new CoaLedger { Id = interestLedgerId, InstitutionId = institutionId, GroupId = groupId, Name = "Interest Income", Code = "4001", IsActive = true });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        var response = await client.PostAsJsonAsync("/api/settings/loan-products",
            new
            {
                name = "Configured product",
                minimumLoanAmount = 0m,
                maximumLoanAmount = 100000m,
                tenureMin = 1,
                tenureMax = 12,
                tenureUnit = "Months",
                interestRatePeriod = "Month",
                managementFeeRatePercent = 5m,
                managementFeeLedgerId = ledgerId,
                interestIncomeLedgerId = interestLedgerId
            });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var product = await response.Content.ReadFromJsonAsync<LoanProduct>();
        Assert.NotNull(product);
        using var verify = app.Services.CreateScope();
        var dbVerify = verify.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var feeHistory = await dbVerify.ManagementFeeConfigurations.SingleAsync();
        Assert.Equal(userId, feeHistory.ActorUserId);
        Assert.Equal(5m, feeHistory.NewRatePercent);
        Assert.Equal(ledgerId, feeHistory.NewLedgerId);
        Assert.True(await dbVerify.AuditEvents.AnyAsync(item =>
            item.InstitutionId == institutionId && item.TargetUserId == userId &&
            item.Action == "loan-product-management-fee-configured" && item.Outcome == "success" &&
            item.EntityId == product.Id.ToString()));
    }

    [Fact]
    public async Task Loan_account_cannot_be_created_without_an_approved_application()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        var loanId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId, "loans.create", "loans.edit", "loans.delete");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanAccounts.Add(new LoanAccount
            {
                Id = loanId,
                InstitutionId = institutionId,
                AccountNumber = "EXISTING-LOAN",
                ClientId = Guid.NewGuid(),
                ProductId = Guid.NewGuid(),
                LoanAmount = 100_000,
                Status = "NEW",
                Balance = 0,
                Tenure = 12,
                TenureUnit = "Months",
            });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        var response = await client.PostAsJsonAsync("/api/access/loan-accounts", new LoanAccount
        {
            AccountNumber = "UNVALIDATED-LOAN",
            ClientId = Guid.NewGuid(),
            ProductId = Guid.NewGuid(),
            LoanAmount = 100_000,
            Balance = 100_000,
            Status = "Disbursed",
            Tenure = 12,
            TenureUnit = "Months",
            InterestRate = 3.5m,
            InterestRatePeriod = "Month"
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var verifyScope = app.Services.CreateScope();
        Assert.Empty(await verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>()
            .LoanAccounts.Where(item => item.AccountNumber == "UNVALIDATED-LOAN").ToListAsync());
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync($"/api/access/loan-accounts/{loanId}",
            new LoanAccount { Status = "Disbursed", Balance = 100_000 })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await client.DeleteAsync($"/api/access/loan-accounts/{loanId}")).StatusCode);
        using var verifyMutationScope = app.Services.CreateScope();
        var existingLoan = await verifyMutationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>()
            .LoanAccounts.SingleAsync(item => item.Id == loanId);
        Assert.Equal("NEW", existingLoan.Status);
        Assert.Equal(0, existingLoan.Balance);
    }

    [Fact]
    public async Task Negative_loan_charge_values_are_rejected_on_create_and_update()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var chargeId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId, "settings.product.create", "settings.product.edit");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanProducts.Add(new LoanProduct
            {
                Id = productId,
                InstitutionId = institutionId,
                Name = "Synthetic product",
                InterestRatePeriod = "Month",
                Charges = [new LoanProductCharge { Id = chargeId, ChargeName = "Existing fee", Value = 5 }]
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/settings/charges",
            new { loanProductId = productId, chargeName = "Fee", chargeFeeType = "Percentage", value = -1 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync($"/api/settings/charges/{chargeId}",
            new { chargeName = "Fee", chargeFeeType = "Percentage", value = -1 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/settings/loan-products",
            new { name = "Invalid product", charges = new[] { new { chargeName = "Fee", value = -1 } } })).StatusCode);
        var invalidStrategy = await client.PostAsJsonAsync("/api/settings/loan-products",
            new { name = "Invalid strategy", minimumLoanAmount = 100000, maximumLoanAmount = 5000000, tenureMin = 1, tenureMax = 24, tenureUnit = "Months", interestRate = 3.5m, interestRateType = "Fixed", interestRatePeriod = "Month", interestRateCalculationMethod = "Reducing Balance With Equal Installment", repaymentStrategy = "Charges, Interest and Principle" });
        Assert.Equal(HttpStatusCode.BadRequest, invalidStrategy.StatusCode);
        Assert.Contains("unsupported component", await invalidStrategy.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        using var verify = app.Services.CreateScope();
        var dbVerify = verify.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(5, (await dbVerify.LoanProductCharges.SingleAsync()).Value);
        Assert.Single(await dbVerify.LoanProducts.ToListAsync());
    }

    [Fact]
    public async Task Product_update_rejects_stale_charge_list_without_removing_charges()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId, "settings.product.edit");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanProducts.Add(new LoanProduct
            {
                Id = productId,
                InstitutionId = institutionId,
                Name = "Synthetic product",
                InterestRatePeriod = "Month",
                Charges = [new LoanProductCharge { Id = Guid.NewGuid(), ChargeName = "Synthetic fee", Value = 5 }]
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        var response = await client.PutAsJsonAsync($"/api/settings/loan-products/{productId}",
            new { name = "Edited", charges = Array.Empty<object>() });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        using var verifyScope = app.Services.CreateScope();
        var saved = await verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>().LoanProductCharges.SingleAsync();
        Assert.Equal(5, saved.Value);
    }

    [Fact]
    public async Task Creating_a_charge_requires_an_explicit_product_in_the_same_institution()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var otherProductId = Guid.NewGuid();
        var incomeGroupId = Guid.NewGuid();
        var incomeLedgerId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId, "settings.product.create");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanProducts.AddRange(
                new LoanProduct { Id = productId, InstitutionId = institutionId, Name = "Synthetic product" },
                new LoanProduct { Id = otherProductId, InstitutionId = Guid.NewGuid(), Name = "Other institution" });
            db.CoaGroups.Add(new Aimscams.Enterprise.Api.Accounting.CoaGroup
            {
                Id = incomeGroupId,
                InstitutionId = institutionId,
                Name = "Income",
                Code = "4",
                GroupType = "Income",
                IsActive = true
            });
            db.CoaLedgers.Add(new Aimscams.Enterprise.Api.Accounting.CoaLedger
            {
                Id = incomeLedgerId,
                InstitutionId = institutionId,
                GroupId = incomeGroupId,
                Name = "Fee income",
                Code = "4101",
                IsActive = true
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/settings/charges",
            new { chargeName = "Synthetic fee" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/settings/charges",
            new { loanProductId = otherProductId, chargeName = "Synthetic fee" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/settings/charges",
            new { loanProductId = productId, chargeName = " ", chargeFeeType = "Fee" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/settings/charges",
            new { loanProductId = productId, chargeName = "Synthetic fee", chargeFeeType = " " })).StatusCode);
        var created = await client.PostAsJsonAsync("/api/settings/charges",
            new { loanProductId = productId, chargeName = "Synthetic fee", incomeLedgerId });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        using var verifyScope = app.Services.CreateScope();
        var saved = await verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>().LoanProductCharges.SingleAsync();
        Assert.Equal(productId, saved.LoanProductId);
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

    private static async Task<Guid> SeedMembershipPolicy(
        IServiceScope scope,
        Guid institutionId,
        string name = "Test individual policy",
        string memberType = "Individual",
        string status = "Approved")
    {
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var policyId = Guid.NewGuid();
        db.MembershipPolicies.Add(new MembershipPolicy
        {
            Id = policyId,
            InstitutionId = institutionId,
            Code = $"TEST-{memberType.ToUpperInvariant()}",
            Name = name,
            Status = status,
            MemberType = memberType,
        });
        await db.SaveChangesAsync();
        return policyId;
    }

    private static async Task SeedBranchScopedUser(
        IServiceScope scope,
        Guid userId,
        Guid institutionId,
        Guid branchId,
        params string[] permissions)
    {
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var roleId = Guid.NewGuid();
        db.Users.Add(new StaffUser
        {
            Id = userId,
            InstitutionId = institutionId,
            NormalizedUserName = "TEST",
            HasAccessToAllBranches = true,
        });
        db.UserRoles.Add(new Microsoft.AspNetCore.Identity.IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        foreach (var permission in permissions)
        {
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = roleId,
                InstitutionId = institutionId,
                InstitutionWide = false,
                BranchId = branchId,
                Permission = permission,
            });
        }
        await db.SaveChangesAsync();
    }

    private static async Task<Guid> SeedClient(
        IServiceScope scope,
        Guid institutionId,
        Guid branchId,
        Guid? membershipPolicyId,
        string clientType,
        string fullName,
        Guid? groupId = null,
        string? profileJson = null)
    {
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var clientId = Guid.NewGuid();
        db.Clients.Add(new Client
        {
            Id = clientId,
            InstitutionId = institutionId,
            BranchId = branchId,
            MembershipPolicyId = membershipPolicyId,
            ClientType = clientType,
            ReferenceNo = $"SYNTHETIC-{clientId:N}",
            MemberNo = $"SYN-{clientId:N}",
            FullName = fullName,
            GroupId = groupId,
            ProfileJson = profileJson,
        });
        await db.SaveChangesAsync();
        return clientId;
    }

    private static async Task AssertBadRequestWithMessageAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var payload = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(payload.RootElement.TryGetProperty("message", out var message));
        Assert.False(string.IsNullOrWhiteSpace(message.GetString()));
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
            JoinedAt = new DateTimeOffset(2026, 11, 30, 0, 0, 0, TimeSpan.FromHours(3)),
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var saved = await created.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(saved);
        Assert.Equal(institutionId, saved.InstitutionId);
        Assert.Equal("9532000001", saved.MemberNo);
        Assert.Equal("9532140001", saved.ReferenceNo);
        Assert.Equal(TimeSpan.Zero, saved.JoinedAt.Offset);
        Assert.Equal(new DateTimeOffset(2026, 11, 29, 21, 0, 0, TimeSpan.Zero), saved.JoinedAt);
        Assert.NotEqual("TEST-CLIENT-001", saved.ReferenceNo);
        var persisted = await editorClient.GetFromJsonAsync<List<Client>>("/api/clients");
        Assert.NotNull(persisted);
        Assert.Contains(persisted, client => client.Id == saved.Id);
    }

    [Fact]
    public async Task Client_update_normalizes_join_date_to_utc()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid policyId;
        Guid clientId;
        using (var seedScope = app.Services.CreateScope())
        {
            await SeedUser(seedScope, userId, institutionId, "clients.view", "clients.edit");
            policyId = await SeedMembershipPolicy(seedScope, institutionId);
            clientId = await SeedClient(seedScope, institutionId, Guid.NewGuid(), policyId, "INDIVIDUAL", "Synthetic update client");
        }

        using var serviceScope = app.Services.CreateScope();
        var service = serviceScope.ServiceProvider.GetRequiredService<ClientService>();
        var updated = await service.UpdateAsync(new Client
        {
            Id = clientId,
            InstitutionId = institutionId,
            FullName = "Synthetic update client",
            MembershipPolicyId = policyId,
            JoinedAt = new DateTimeOffset(2026, 11, 30, 0, 0, 0, TimeSpan.FromHours(3)),
        }, CancellationToken.None);

        Assert.Equal(TimeSpan.Zero, updated.JoinedAt.Offset);
        Assert.Equal(new DateTimeOffset(2026, 11, 29, 21, 0, 0, TimeSpan.Zero), updated.JoinedAt);
    }

    [Fact]
    public async Task Registered_client_flows_through_loan_application_approval_and_supported_reports()
    {
        var creatorId = Guid.NewGuid();
        var approverId = Guid.NewGuid();
        var alternateApproverId = Guid.NewGuid();
        var nonReviewerId = Guid.NewGuid();
        var outOfBranchViewerId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid policyId;
        Guid productId;
        var branchId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, creatorId, institutionId,
                "clients.view", "clients.edit", "loans.view", "loans.create", "loans.edit", "loans.approve", "dashboard.members.view");
            await SeedUser(scope, approverId, institutionId,
                "loans.view", "loans.approve");
            await SeedUser(scope, alternateApproverId, institutionId,
                "loans.view", "loans.approve");
            await SeedBranchScopedUser(scope, nonReviewerId, institutionId, branchId, "loans.view", "loans.edit");
            await SeedBranchScopedUser(scope, outOfBranchViewerId, institutionId, Guid.NewGuid(), "loans.view");
            policyId = await SeedMembershipPolicy(scope, institutionId);
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Branches.Add(new Branch { Id = branchId, InstitutionId = institutionId, Name = "Test branch", Code = "TEST", IsActive = true });
            var incomeGroupId = Guid.NewGuid();
            var interestIncomeLedgerId = Guid.NewGuid();
            db.CoaGroups.Add(new CoaGroup { Id = incomeGroupId, InstitutionId = institutionId, Name = "Interest Income", Code = "40", GroupType = "Income" });
            db.CoaLedgers.Add(new CoaLedger { Id = interestIncomeLedgerId, InstitutionId = institutionId, GroupId = incomeGroupId, Code = "4001", Name = "Interest Income on Asset Loan", IsActive = true });
            productId = Guid.NewGuid();
            db.LoanProducts.Add(new LoanProduct
            {
                Id = productId,
                InstitutionId = institutionId,
                Name = "Synthetic workflow product",
                Status = "Active",
                MinimumLoanAmount = 50_000,
                MaximumLoanAmount = 500_000,
                TenureMin = 1,
                TenureMax = 12,
                TenureUnit = "Months",
                InterestRate = 3.5m,
                InterestRatePeriod = "Month",
                InterestIncomeLedgerId = interestIncomeLedgerId,
                InterestRateType = "Fixed",
                RepaymentStrategy = "Charges, Interest and Principal",
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", creatorId.ToString());

        var registration = await client.PostAsJsonAsync("/api/clients", new Client
        {
            ReferenceNo = "FLOW-CLIENT-001",
            FullName = "Synthetic workflow client",
            MembershipPolicyId = policyId,
            BranchId = branchId,
            ProfileJson = "{\"kycDocuments\":[{\"type\":\"NationalId\",\"name\":\"synthetic-id.pdf\"}]}",
        });
        Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        var member = await registration.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(member);

        var kycApproval = await client.PostAsync($"/api/clients/{member.Id}/kyc/approve", content: null);
        Assert.Equal(HttpStatusCode.OK, kycApproval.StatusCode);

        var applicationResponse = await client.PostAsJsonAsync("/api/access/loan-applications", new LoanApplication
        {
            ClientId = member.Id,
            MemberName = member.FullName,
            ProductId = productId,
            ProductName = "Forged product name",
            MemberNo = "FORGED-MEMBER",
            LoanOfficerId = approverId,
            LoanOfficerName = "Forged maker",
            Status = "Approved",
            Stage = "Approved",
            PrincipalAmount = 100_000,
            Tenure = 6,
            InterestRate = 99m,
            InterestRatePeriod = "Month",
            InterestCalculationMethod = "Unsupported",
            GracePeriod = 99,
        });
        Assert.True(applicationResponse.StatusCode == HttpStatusCode.Created, await applicationResponse.Content.ReadAsStringAsync());
        var application = await applicationResponse.Content.ReadFromJsonAsync<LoanApplication>();
        Assert.NotNull(application);
        Assert.Equal(institutionId, application.InstitutionId);
        Assert.Equal(creatorId, application.LoanOfficerId);
        Assert.Equal(member.FullName, application.MemberName);
        Assert.Equal(member.MemberNo, application.MemberNo);
        Assert.Equal("Synthetic workflow product", application.ProductName);
        Assert.Equal(3.5m, application.InterestRate);
        Assert.Equal(0, application.GracePeriod);
        Assert.Equal("Pending", application.Status);
        Assert.Equal("KYC & Documentation", application.Stage);

        var tamperedUpdate = await client.PutAsJsonAsync($"/api/access/loan-applications/{application.Id}", new LoanApplication
        {
            ClientId = member.Id,
            ProductId = productId,
            PrincipalAmount = 100_000,
            Tenure = 6,
            TenurePeriod = "Months",
            Status = "Approved",
            Stage = "Approved",
            LoanOfficerId = approverId,
            LoanOfficerName = "Forged maker",
        });
        Assert.Equal(HttpStatusCode.OK, tamperedUpdate.StatusCode);
        var afterTamperedUpdate = await tamperedUpdate.Content.ReadFromJsonAsync<LoanApplication>();
        Assert.NotNull(afterTamperedUpdate);
        Assert.Equal(creatorId, afterTamperedUpdate.LoanOfficerId);
        Assert.Equal("Pending", afterTamperedUpdate.Status);
        Assert.Equal("KYC & Documentation", afterTamperedUpdate.Stage);

        using var outOfBranchViewer = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        outOfBranchViewer.DefaultRequestHeaders.Add("X-Test-User", outOfBranchViewerId.ToString());
        var restrictedDocuments = await outOfBranchViewer.GetAsync($"/api/access/loan-applications/{application.Id}/documents");
        Assert.Equal(HttpStatusCode.Forbidden, restrictedDocuments.StatusCode);

        var invalidAssignment = await client.PutAsJsonAsync($"/api/access/loan-applications/{application.Id}/assign", new
        {
            userId = nonReviewerId,
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidAssignment.StatusCode);

        var assignment = await client.PutAsJsonAsync($"/api/access/loan-applications/{application.Id}/assign", new
        {
            userId = approverId,
            userName = "Client supplied display name",
        });
        Assert.Equal(HttpStatusCode.NoContent, assignment.StatusCode);

        var selfApproval = await client.PostAsync($"/api/access/loan-applications/{application.Id}/approve", content: null);
        Assert.Equal(HttpStatusCode.Forbidden, selfApproval.StatusCode);
        var afterSelfApproval = await client.GetFromJsonAsync<LoanApplication>($"/api/access/loan-applications/{application.Id}");
        Assert.NotNull(afterSelfApproval);
        Assert.Equal("Pending", afterSelfApproval.Status);
        Assert.Equal("KYC & Documentation", afterSelfApproval.Stage);

        using var alternateApproverClient = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        alternateApproverClient.DefaultRequestHeaders.Add("X-Test-User", alternateApproverId.ToString());
        var wrongChecker = await alternateApproverClient.PostAsync($"/api/access/loan-applications/{application.Id}/approve", content: null);
        Assert.Equal(HttpStatusCode.Forbidden, wrongChecker.StatusCode);

        using var approverClient = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        approverClient.DefaultRequestHeaders.Add("X-Test-User", approverId.ToString());
        for (var stage = 0; stage < 4; stage += 1)
        {
            var stageApproval = await approverClient.PostAsync($"/api/access/loan-applications/{application.Id}/approve", content: null);
            Assert.Equal(HttpStatusCode.NoContent, stageApproval.StatusCode);
        }
        var savedApplication = await client.GetFromJsonAsync<LoanApplication>($"/api/access/loan-applications/{application.Id}");
        Assert.NotNull(savedApplication);
        Assert.Equal("Approved", savedApplication.Status);
        Assert.NotNull(savedApplication.LinkedLoanAccountId);
        var repeatedApproval = await approverClient.PostAsync($"/api/access/loan-applications/{application.Id}/approve", content: null);
        Assert.Equal(HttpStatusCode.Conflict, repeatedApproval.StatusCode);
        var stageHistory = await approverClient.GetFromJsonAsync<List<LoanApplicationStageHistory>>(
            $"/api/access/loan-applications/{application.Id}/stage-history");
        Assert.NotNull(stageHistory);
        Assert.Equal(5, stageHistory.Count);
        Assert.Equal(1, stageHistory.Count(entry => entry.Decision == "Assigned"));
        Assert.Equal(4, stageHistory.Count(entry => entry.Decision == "Approved"));
        var lateAssignment = await client.PutAsJsonAsync($"/api/access/loan-applications/{application.Id}/assign", new
        {
            userId = approverId,
        });
        Assert.Equal(HttpStatusCode.Conflict, lateAssignment.StatusCode);
        var lateDocument = await client.PostAsJsonAsync($"/api/access/loan-applications/{application.Id}/documents",
            new LoanApplicationDocument { DocumentType = "Approval evidence", FileName = "late.txt" });
        Assert.Equal(HttpStatusCode.Forbidden, lateDocument.StatusCode);
        var postDecisionNote = await client.PostAsJsonAsync($"/api/access/loan-applications/{application.Id}/notes",
            new LoanApplicationNote { Note = "Post-decision audit note" });
        Assert.Equal(HttpStatusCode.Created, postDecisionNote.StatusCode);

        var loanCreation = await client.PostAsync(
            $"/api/access/loan-applications/{application.Id}/create-loan-account", content: null);
        Assert.Equal(HttpStatusCode.OK, loanCreation.StatusCode);
        var loan = await loanCreation.Content.ReadFromJsonAsync<LoanAccount>();
        Assert.NotNull(loan);
        Assert.Equal(application.Id, loan.LoanApplicationId);
        Assert.Equal("NEW", loan.Status);
        Assert.Equal(100_000, loan.LoanAmount);
        Assert.Equal(0, loan.Balance);
        Assert.Equal("Fixed", loan.InterestRateType);
        Assert.Equal("Month", loan.InterestRatePeriod);

        var repeatedLoanCreation = await client.PostAsync(
            $"/api/access/loan-applications/{application.Id}/create-loan-account", content: null);
        Assert.Equal(HttpStatusCode.OK, repeatedLoanCreation.StatusCode);
        var repeatedLoan = await repeatedLoanCreation.Content.ReadFromJsonAsync<LoanAccount>();
        Assert.NotNull(repeatedLoan);
        Assert.Equal(loan.Id, repeatedLoan.Id);
        var loanRows = await client.GetFromJsonAsync<List<LoanAccount>>("/api/access/loan-accounts");
        Assert.NotNull(loanRows);
        Assert.Contains(loanRows, row => row.Id == loan.Id && row.Status == "NEW");

        var clientReportRows = await client.GetFromJsonAsync<List<Client>>("/api/clients");
        var applicationReportRows = await client.GetFromJsonAsync<List<LoanApplication>>("/api/access/loan-applications");
        Assert.NotNull(clientReportRows);
        Assert.NotNull(applicationReportRows);
        Assert.Contains(clientReportRows, row => row.Id == member.Id);
        Assert.Contains(applicationReportRows, row => row.Id == application.Id && row.Status == "Approved");

        // Disbursement and repayment remain transaction-posting workflows and are verified separately.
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
    public async Task Savings_accounts_can_be_filtered_by_client()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var otherClientId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "savings.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.SavingsAccounts.AddRange(
                new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = institution, ClientId = clientId, AccountNumber = "SAV-A1" },
                new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = institution, ClientId = clientId, AccountNumber = "SAV-A2" },
                new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = institution, ClientId = otherClientId, AccountNumber = "SAV-B1" },
                new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = otherInstitution, ClientId = clientId, AccountNumber = "SAV-OTHER" });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync($"/api/access/savings-accounts?clientId={clientId}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var accounts = await response.Content.ReadFromJsonAsync<List<SavingsAccount>>();
        Assert.NotNull(accounts);
        Assert.Equal(new[] { "SAV-A1", "SAV-A2" }, accounts.Select(account => account.AccountNumber).ToArray());
    }

    [Fact]
    public async Task Client_kyc_approval_sets_verified_status_and_records_audit_event()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var policyId = Guid.Empty;
        var clientId = Guid.Empty;
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "clients.view", "clients.edit");
            policyId = await SeedMembershipPolicy(scope, institution);
            clientId = await SeedClient(scope, institution, Guid.NewGuid(), policyId, "INDIVIDUAL", "KYC Synthetic Member", profileJson: "{\"kycDocuments\":[{\"type\":\"NationalId\",\"name\":\"synthetic-id.pdf\"}]}");
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsync($"/api/clients/{clientId}/kyc/approve", null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = await response.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(updated);
        Assert.Equal("VERIFIED", updated.KycStatus);

        using var scopeAfter = app.Services.CreateScope();
        var db = scopeAfter.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var saved = await db.Clients.AsNoTracking().SingleAsync(item => item.Id == clientId);
        Assert.Equal("VERIFIED", saved.KycStatus);
        var audit = await db.AuditEvents.AsNoTracking()
            .SingleAsync(item => item.EntityId == clientId.ToString() && item.Action == "client-kyc-approved");
        Assert.Equal("success", audit.Outcome);
        Assert.Equal(userId, audit.TargetUserId);

        var secondResponse = await client.PostAsync($"/api/clients/{clientId}/kyc/approve", null);
        Assert.Equal(HttpStatusCode.BadRequest, secondResponse.StatusCode);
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
    public async Task Loan_arrears_report_derives_schedule_balances_and_respects_branch_scope()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var otherBranchId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var outsideLoanId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedBranchScopedUser(scope, userId, institutionId, branchId, "reports.view", "settings.product.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanAccounts.AddRange(
                new LoanAccount
                {
                    Id = loanId,
                    InstitutionId = institutionId,
                    BranchId = branchId,
                    AccountNumber = "SYNTH-ARREARS-001",
                    MemberName = "Synthetic member",
                    ProductName = "Synthetic product",
                    Status = "ACTIVE",
                    GracePeriodBeforeArrear = 2,
                    DaysBeforeNPA = 2,
                    ExcludeHolidaysOnArrears = true,
                    LoanAmount = 100m,
                    Balance = 0m,
                    DisbursedPrincipalMinorUnits = 10_000,
                    RepaidPrincipalMinorUnits = 2_000
                },
                new LoanAccount
                {
                    Id = outsideLoanId,
                    InstitutionId = institutionId,
                    BranchId = otherBranchId,
                    AccountNumber = "SYNTH-ARREARS-OUTSIDE",
                    MemberName = "Other synthetic member",
                    Status = "ACTIVE",
                    LoanAmount = 50m,
                    Balance = 50m
                });
            db.LoanScheduleInstallments.AddRange(
                new LoanScheduleInstallment
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institutionId,
                    LoanAccountId = loanId,
                    Sequence = 1,
                    DueDate = new DateOnly(2026, 1, 10),
                    PrincipalDueMinorUnits = 10_000,
                    PrincipalPaidMinorUnits = 2_000,
                    InterestDueMinorUnits = 2_000,
                    InterestPaidMinorUnits = 500
                },
                new LoanScheduleInstallment
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institutionId,
                    LoanAccountId = outsideLoanId,
                    Sequence = 1,
                    DueDate = new DateOnly(2026, 1, 10),
                    PrincipalDueMinorUnits = 5_000
                });
            db.Holidays.Add(new Holiday
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                BranchId = branchId,
                Name = "Synthetic holiday",
                HolidayDate = new DateOnly(2026, 1, 13)
            });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        var response = await client.GetAsync("/api/access/loan-arrears?asOfDate=2026-01-15");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var payload = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var rows = payload.RootElement.EnumerateArray().ToList();
        var row = Assert.Single(rows);
        Assert.Equal(loanId, row.GetProperty("id").GetGuid());
        Assert.Equal("DELINQUENT", row.GetProperty("status").GetString());
        Assert.Equal(80m, row.GetProperty("balance").GetDecimal());
        Assert.Equal(2, row.GetProperty("overdueDays").GetInt32());
        Assert.Equal("1-30", row.GetProperty("agingBucket").GetString());
        Assert.Equal(8_000, row.GetProperty("overduePrincipalMinorUnits").GetInt64());
        Assert.Equal(1_500, row.GetProperty("overdueInterestMinorUnits").GetInt64());
        Assert.Equal(9_500, row.GetProperty("scheduledPrincipalAndInterestMinorUnits").GetInt64());
        Assert.True(row.GetProperty("npaThresholdReached").GetBoolean(), row.GetRawText());
        Assert.Equal("2026-01-15", row.GetProperty("asOfDate").GetString());

        var unverifiedProvisioning = await client.GetAsync("/api/settings/loan-provisioning?asOfDate=2026-02-10");
        Assert.Equal(HttpStatusCode.OK, unverifiedProvisioning.StatusCode);
        using (var unverifiedPayload = JsonDocument.Parse(await unverifiedProvisioning.Content.ReadAsStringAsync()))
        {
            var unverifiedRow = Assert.Single(unverifiedPayload.RootElement.EnumerateArray());
            Assert.Equal("Unverified: institution profile or current rules", unverifiedRow.GetProperty("regulatoryApplicability").GetString());
            Assert.True(unverifiedRow.GetProperty("regulatoryClassification").ValueKind is JsonValueKind.Null);
            Assert.True(unverifiedRow.GetProperty("minimumProvisionPercent").ValueKind is JsonValueKind.Null);
            Assert.Equal(0, unverifiedRow.GetProperty("provisionAmountMinorUnits").GetInt64());
            Assert.Equal("Unavailable until the applicable regime is verified",
                unverifiedRow.GetProperty("recoveryActionStatus").GetString());
        }

        using (var profileScope = app.Services.CreateScope())
        {
            var db = profileScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var profileValues = new Dictionary<string, string>(StringComparer.Ordinal)
            {
                [InstitutionRegulatoryAttribute.Jurisdiction] = "Mainland Tanzania",
                [InstitutionRegulatoryAttribute.LegalForm] = "SACCOS",
                [InstitutionRegulatoryAttribute.RegulatoryTier] = "Tier 3"
            };
            foreach (var attribute in InstitutionRegulatoryAttribute.Required.Keys)
            {
                db.InstitutionRegulatoryFacts.Add(new InstitutionRegulatoryFact
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institutionId,
                    AttributeCode = attribute,
                    Value = profileValues.GetValueOrDefault(attribute, "Verified fixture value"),
                    EvidenceTitle = "Isolated verification fixture",
                    EvidenceReference = "fixture-only",
                    Status = InstitutionRegulatoryFactStatus.Verified,
                    SubmittedByUserId = userId,
                    SubmittedAt = DateTimeOffset.UtcNow,
                    VerifiedByUserId = Guid.NewGuid(),
                    VerifiedAt = DateTimeOffset.UtcNow
                });
            }
            await db.SaveChangesAsync();
        }

        var verifiedProvisioning = await client.GetAsync("/api/settings/loan-provisioning?asOfDate=2026-02-10");
        Assert.Equal(HttpStatusCode.OK, verifiedProvisioning.StatusCode);
        using (var verifiedPayload = JsonDocument.Parse(await verifiedProvisioning.Content.ReadAsStringAsync()))
        {
            var verifiedRow = Assert.Single(verifiedPayload.RootElement.EnumerateArray());
            Assert.Equal("Applicable: Mainland Tier 3 SACCOS", verifiedRow.GetProperty("regulatoryApplicability").GetString());
            Assert.Equal("Especially Mentioned", verifiedRow.GetProperty("regulatoryClassification").GetString());
            Assert.Equal(10m, verifiedRow.GetProperty("minimumProvisionPercent").GetDecimal());
            Assert.Equal(0, verifiedRow.GetProperty("provisionAmountMinorUnits").GetInt64());
            Assert.Equal("No provisioning rule is selected on this product",
                verifiedRow.GetProperty("provisionAmountStatus").GetString());
            Assert.Contains("14-day notice period", verifiedRow.GetProperty("recoveryActionStatus").GetString());
        }

        Assert.Equal(HttpStatusCode.BadRequest,
            (await client.GetAsync("/api/access/loan-arrears?asOfDate=14-01-2026")).StatusCode);
    }

    [Fact]
    public async Task Loan_provisioning_rules_persist_criteria_and_only_reference_active_institution_ledgers()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var foreignLedgerId = Guid.NewGuid();
        var ledgers = new Guid[3];
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "settings.product.view", "settings.product.edit");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var groups = Enumerable.Range(0, 3).Select(index => new CoaGroup
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                Name = $"Synthetic provisioning group {index}",
                Code = $"SYN-{index}",
                GroupType = index == 0 ? "Liability" : index == 1 ? "Expense" : "Income",
                IsActive = true
            }).ToArray();
            var crossInstitutionGroup = new CoaGroup
            {
                Id = Guid.NewGuid(),
                InstitutionId = otherInstitution,
                Name = "Other synthetic group",
                Code = "OTHER",
                GroupType = "Liability",
                IsActive = true
            };
            var ledgerRows = groups.Select((group, index) => new CoaLedger
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                GroupId = group.Id,
                Name = $"Synthetic provisioning ledger {index}",
                Code = $"SYN-L{index}",
                IsActive = true
            }).ToArray();
            ledgers = ledgerRows.Select(ledger => ledger.Id).ToArray();
            var crossInstitutionLedger = new CoaLedger
            {
                Id = foreignLedgerId,
                InstitutionId = otherInstitution,
                GroupId = crossInstitutionGroup.Id,
                Name = "Other synthetic ledger",
                Code = "OTHER-L",
                IsActive = true
            };
            db.CoaGroups.AddRange(groups);
            db.CoaGroups.Add(crossInstitutionGroup);
            db.CoaLedgers.AddRange(ledgerRows);
            db.CoaLedgers.Add(crossInstitutionLedger);
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        var rule = new LoanProvisioningRuleInput("SYNTH-PROV", "Synthetic approved test rule", "ACTIVE", null,
            "SCHEDULED_PRINCIPAL_OUTSTANDING",
        [
            new("Current", 0, 30, 0, ledgers[0], ledgers[1], ledgers[2]),
            new("Past due", 31, null, 1000, ledgers[0], ledgers[1], ledgers[2])
        ]);
        var created = await client.PostAsJsonAsync("/api/settings/loan-provisioning-rules", rule);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var list = await client.GetFromJsonAsync<List<LoanProvisioningRule>>("/api/settings/loan-provisioning-rules");
        Assert.NotNull(list);
        var persisted = Assert.Single(list);
        Assert.Equal("SYNTH-PROV", persisted.Code);
        Assert.Equal(2, persisted.Criteria.Count);
        Assert.Equal(1000, persisted.Criteria.Single(item => item.Category == "Past due").RateBasisPoints);

        rule = rule with { Criteria = [new("Current", 0, null, 100, foreignLedgerId, ledgers[1], ledgers[2])] };
        var invalid = await client.PostAsJsonAsync("/api/settings/loan-provisioning-rules", rule);
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        Assert.Single(await client.GetFromJsonAsync<List<LoanProvisioningRule>>("/api/settings/loan-provisioning-rules") ?? []);
    }

    [Fact]
    public async Task Catalog_endpoints_persist_and_isolate_synthetic_records()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        var interestGroupId = Guid.NewGuid();
        var interestLedgerId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution,
                "settings.product.view", "settings.product.create", "settings.product.edit");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.CoaGroups.Add(new CoaGroup { Id = interestGroupId, InstitutionId = institution, Name = "Interest Income", GroupType = "Income", IsActive = true });
            db.CoaLedgers.Add(new CoaLedger { Id = interestLedgerId, InstitutionId = institution, GroupId = interestGroupId, Name = "Interest Income", Code = "4001", IsActive = true });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var loanResponse = await client.PostAsJsonAsync("/api/settings/loan-products",
            new LoanProduct
            {
                Name = "Synthetic loan",
                LoanType = "Group",
                MinimumLoanAmount = 0m,
                MaximumLoanAmount = 100000m,
                TenureMin = 1,
                TenureMax = 12,
                TenureUnit = "Months",
                InterestRatePeriod = "Month",
                InterestIncomeLedgerId = interestLedgerId
            });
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
        Assert.Equal("9532130002", second.AccountNumber);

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
        Assert.Equal("9532000001", firstClient.MemberNo);
        Assert.Equal("9532140001", firstClient.ReferenceNo);
        Assert.NotEqual("CLIENT-SUPPLIED", firstClient.MemberNo);
        Assert.NotEqual("SYN-REF-1", firstClient.ReferenceNo);
        var persistedClients = await client.GetFromJsonAsync<List<Client>>("/api/clients");
        Assert.NotNull(persistedClients);
        Assert.Contains(persistedClients, item => item.Id == firstClient.Id &&
            item.MemberNo == "9532000001" && item.ReferenceNo == "9532140001");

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
        Assert.Equal("9532000002", secondClient.MemberNo);
        Assert.Equal("9532140002", secondClient.ReferenceNo);
        Assert.NotEqual("SYN-REF-2", secondClient.ReferenceNo);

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
        Assert.Equal("9532020001", firstAccount.AccountNumber);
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
        Assert.Equal("9532020002", secondAccount.AccountNumber);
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

    [Fact]
    public async Task Client_registration_options_return_scoped_branches_policies_groups_and_identifier_previews()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var allowedBranchId = Guid.NewGuid();
        var deniedBranchId = Guid.NewGuid();
        var otherBranchId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid individualPolicyId;
        Guid groupPolicyId;
        Guid draftPolicyId;
        Guid allowedGroupId;
        Guid deniedGroupId;
        Guid otherGroupId;
        Guid individualClientId;
        using (var scope = app.Services.CreateScope())
        {
            await SeedBranchScopedUser(scope, userId, institution, allowedBranchId, "clients.edit", "clients.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Branches.AddRange(
                new Branch
                {
                    Id = allowedBranchId,
                    InstitutionId = institution,
                    Name = "Allowed synthetic branch",
                    Code = "ALLOW",
                    IsActive = true,
                    IsDefault = true,
                },
                new Branch
                {
                    Id = deniedBranchId,
                    InstitutionId = institution,
                    Name = "Denied synthetic branch",
                    Code = "DENY",
                    IsActive = true,
                },
                new Branch
                {
                    Id = otherBranchId,
                    InstitutionId = otherInstitution,
                    Name = "Other institution branch",
                    Code = "OTHER",
                    IsActive = true,
                });
            await db.SaveChangesAsync();

            individualPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic individual policy", "Individual");
            groupPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic group policy", "Group");
            draftPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic draft policy", "Individual", "Draft");
            allowedGroupId = await SeedClient(scope, institution, allowedBranchId, groupPolicyId, "GROUP", "Allowed synthetic group");
            deniedGroupId = await SeedClient(scope, institution, deniedBranchId, groupPolicyId, "GROUP", "Denied synthetic group");
            otherGroupId = await SeedClient(scope, otherInstitution, otherBranchId, groupPolicyId, "GROUP", "Other institution group");
            individualClientId = await SeedClient(scope, institution, allowedBranchId, individualPolicyId, "INDIVIDUAL", "Synthetic individual client");
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        var response = await client.GetAsync("/api/clients/registration-options");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var payload = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = payload.RootElement;

        var branchIds = root.GetProperty("branches").EnumerateArray()
            .Select(item => item.GetProperty("id").GetGuid()).ToList();
        Assert.Contains(allowedBranchId, branchIds);
        Assert.DoesNotContain(deniedBranchId, branchIds);
        Assert.DoesNotContain(otherBranchId, branchIds);

        var policies = root.GetProperty("membershipPolicies").EnumerateArray()
            .ToDictionary(item => item.GetProperty("id").GetGuid(), item => item.GetProperty("memberType").GetString());
        Assert.Equal("Individual", policies[individualPolicyId]);
        Assert.Equal("Group", policies[groupPolicyId]);
        Assert.DoesNotContain(draftPolicyId, policies.Keys);

        var groups = root.GetProperty("groups").EnumerateArray().ToList();
        var groupIds = groups.Select(item => item.GetProperty("id").GetGuid()).ToList();
        Assert.Contains(allowedGroupId, groupIds);
        Assert.DoesNotContain(deniedGroupId, groupIds);
        Assert.DoesNotContain(otherGroupId, groupIds);
        Assert.DoesNotContain(individualClientId, groupIds);
        var allowedGroup = groups.Single(item => item.GetProperty("id").GetGuid() == allowedGroupId);
        Assert.Equal("Allowed synthetic group", allowedGroup.GetProperty("name").GetString());

        Assert.Equal("9532000001", root.GetProperty("nextMemberNo").GetString());
        Assert.Equal("9532140001", root.GetProperty("nextReferenceNo").GetString());
    }

    [Fact]
    public async Task Client_registration_accepts_individual_and_group_clients_and_ignores_supplied_identifiers()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid individualPolicyId;
        Guid groupPolicyId;
        Guid persistedGroupId;
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "clients.view", "clients.edit");
            individualPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic individual policy", "Individual");
            groupPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic group policy", "Group");
            persistedGroupId = await SeedClient(scope, institution, Guid.NewGuid(), groupPolicyId, "GROUP", "Persisted synthetic group");
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var individualResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            MemberNo = "SUPPLIED-MEMBER",
            ReferenceNo = "SUPPLIED-REF",
            ClientType = "INDIVIDUAL",
            FullName = "Synthetic individual member",
            MembershipPolicyId = individualPolicyId,
        });
        Assert.Equal(HttpStatusCode.Created, individualResponse.StatusCode);
        var individual = await individualResponse.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(individual);
        Assert.Equal("INDIVIDUAL", individual.ClientType);
        Assert.Equal("9532000001", individual.MemberNo);
        Assert.Equal("9532140001", individual.ReferenceNo);
        Assert.NotEqual("SUPPLIED-MEMBER", individual.MemberNo);
        Assert.NotEqual("SUPPLIED-REF", individual.ReferenceNo);

        var groupResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            MemberNo = "SUPPLIED-GROUP-MEMBER",
            ReferenceNo = "SUPPLIED-GROUP-REF",
            ClientType = "group",
            FullName = "Synthetic group member",
            MembershipPolicyId = groupPolicyId,
            GroupId = persistedGroupId,
        });
        Assert.Equal(HttpStatusCode.Created, groupResponse.StatusCode);
        var group = await groupResponse.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(group);
        Assert.Equal("GROUP", group.ClientType);
        Assert.Equal("9532000002", group.MemberNo);
        Assert.Equal("9532140002", group.ReferenceNo);
        Assert.Equal(persistedGroupId, group.GroupId);
        Assert.NotEqual("SUPPLIED-GROUP-MEMBER", group.MemberNo);
        Assert.NotEqual("SUPPLIED-GROUP-REF", group.ReferenceNo);
    }

    [Fact]
    public async Task Client_registration_rejects_policy_mismatch_and_unknown_client_type()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid individualPolicyId;
        Guid groupPolicyId;
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "clients.view", "clients.edit");
            individualPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic individual policy", "Individual");
            groupPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic group policy", "Group");
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var individualMismatch = await client.PostAsJsonAsync("/api/clients", new Client
        {
            ClientType = "INDIVIDUAL",
            FullName = "Synthetic mismatch individual",
            MembershipPolicyId = groupPolicyId,
        });
        await AssertBadRequestWithMessageAsync(individualMismatch);

        var groupMismatch = await client.PostAsJsonAsync("/api/clients", new Client
        {
            ClientType = "GROUP",
            FullName = "Synthetic mismatch group",
            MembershipPolicyId = individualPolicyId,
        });
        await AssertBadRequestWithMessageAsync(groupMismatch);

        var unknownType = await client.PostAsJsonAsync("/api/clients", new Client
        {
            ClientType = "SYNTHETIC-UNKNOWN",
            FullName = "Synthetic unknown type",
            MembershipPolicyId = individualPolicyId,
        });
        await AssertBadRequestWithMessageAsync(unknownType);

        var clients = await client.GetFromJsonAsync<List<Client>>("/api/clients");
        Assert.NotNull(clients);
        Assert.Empty(clients);
    }

    [Fact]
    public async Task Client_registration_validates_group_id_within_branch_and_institution_scope()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var allowedBranchId = Guid.NewGuid();
        var deniedBranchId = Guid.NewGuid();
        var otherBranchId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid individualPolicyId;
        Guid groupPolicyId;
        Guid otherIndividualPolicyId;
        Guid allowedGroupId;
        Guid deniedGroupId;
        Guid otherGroupId;
        using (var scope = app.Services.CreateScope())
        {
            await SeedBranchScopedUser(scope, userId, institution, allowedBranchId, "clients.edit", "clients.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Branches.AddRange(
                new Branch { Id = allowedBranchId, InstitutionId = institution, Name = "Allowed branch", Code = "ALLOW", IsActive = true },
                new Branch { Id = deniedBranchId, InstitutionId = institution, Name = "Denied branch", Code = "DENY", IsActive = true },
                new Branch { Id = otherBranchId, InstitutionId = otherInstitution, Name = "Other branch", Code = "OTHER", IsActive = true });
            await db.SaveChangesAsync();

            individualPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic individual policy", "Individual");
            groupPolicyId = await SeedMembershipPolicy(scope, institution, "Synthetic group policy", "Group");
            otherIndividualPolicyId = await SeedMembershipPolicy(scope, otherInstitution, "Other individual policy", "Individual");
            var otherGroupPolicyId = await SeedMembershipPolicy(scope, otherInstitution, "Other group policy", "Group");
            allowedGroupId = await SeedClient(scope, institution, allowedBranchId, groupPolicyId, "GROUP", "Allowed synthetic group");
            deniedGroupId = await SeedClient(scope, institution, deniedBranchId, groupPolicyId, "GROUP", "Denied synthetic group");
            otherGroupId = await SeedClient(scope, otherInstitution, otherBranchId, otherGroupPolicyId, "GROUP", "Other institution group");
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var validGroupResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = allowedBranchId,
            ClientType = "INDIVIDUAL",
            FullName = "Synthetic member with valid group",
            MembershipPolicyId = individualPolicyId,
            GroupId = allowedGroupId,
        });
        Assert.Equal(HttpStatusCode.Created, validGroupResponse.StatusCode);
        var validGroupMember = await validGroupResponse.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(validGroupMember);
        Assert.Equal(allowedGroupId, validGroupMember.GroupId);

        var deniedGroupResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = allowedBranchId,
            ClientType = "INDIVIDUAL",
            FullName = "Synthetic member with denied group",
            MembershipPolicyId = individualPolicyId,
            GroupId = deniedGroupId,
        });
        await AssertBadRequestWithMessageAsync(deniedGroupResponse);

        var otherInstitutionGroupResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = allowedBranchId,
            ClientType = "INDIVIDUAL",
            FullName = "Synthetic member with other institution group",
            MembershipPolicyId = individualPolicyId,
            GroupId = otherGroupId,
        });
        await AssertBadRequestWithMessageAsync(otherInstitutionGroupResponse);

        var missingGroupResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = allowedBranchId,
            ClientType = "INDIVIDUAL",
            FullName = "Synthetic member with missing group",
            MembershipPolicyId = individualPolicyId,
            GroupId = Guid.NewGuid(),
        });
        await AssertBadRequestWithMessageAsync(missingGroupResponse);

        var deniedBranchResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = deniedBranchId,
            ClientType = "INDIVIDUAL",
            FullName = "Synthetic member in denied branch",
            MembershipPolicyId = individualPolicyId,
        });
        Assert.Equal(HttpStatusCode.Forbidden, deniedBranchResponse.StatusCode);

        var otherInstitutionPolicyResponse = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = allowedBranchId,
            ClientType = "INDIVIDUAL",
            FullName = "Synthetic member with other institution policy",
            MembershipPolicyId = otherIndividualPolicyId,
        });
        await AssertBadRequestWithMessageAsync(otherInstitutionPolicyResponse);

        var clients = await client.GetFromJsonAsync<List<Client>>("/api/clients");
        Assert.NotNull(clients);
        Assert.Contains(clients, item => item.Id == validGroupMember.Id);
        Assert.DoesNotContain(clients, item => item.Id == deniedGroupId);
        Assert.DoesNotContain(clients, item => item.Id == otherGroupId);
    }

    [Fact]
    public async Task Loan_application_withdraw_returns_no_content_and_blocks_repeat()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid policyId;
        Guid productId;
        var branchId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId,
                "clients.view", "clients.edit", "loans.view", "loans.create", "loans.approve");
            policyId = await SeedMembershipPolicy(scope, institutionId);
            productId = Guid.NewGuid();
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Branches.Add(new Branch { Id = branchId, InstitutionId = institutionId, Name = "Test branch", Code = "TEST", IsActive = true });
            db.LoanProducts.Add(new LoanProduct
            {
                Id = productId,
                InstitutionId = institutionId,
                Name = "Synthetic withdraw product",
                Status = "Active",
                MinimumLoanAmount = 50_000,
                MaximumLoanAmount = 500_000,
                TenureMin = 1,
                TenureMax = 12,
                TenureUnit = "Months",
                InterestRate = 3.5m,
                InterestRatePeriod = "Month",
                InterestRateType = "Fixed",
                RepaymentStrategy = "Charges, Interest and Principal",
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var registration = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = branchId,
            ReferenceNo = "WD-CLIENT-001",
            FullName = "Synthetic withdraw client",
            MembershipPolicyId = policyId,
            ProfileJson = "{\"kycDocuments\":[{\"type\":\"NationalId\",\"name\":\"synthetic-id.pdf\"}]}",
        });
        Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        var member = await registration.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(member);

        var kycApproval = await client.PostAsync($"/api/clients/{member.Id}/kyc/approve", content: null);
        Assert.Equal(HttpStatusCode.OK, kycApproval.StatusCode);

        var applicationResponse = await client.PostAsJsonAsync("/api/access/loan-applications", new LoanApplication
        {
            ClientId = member.Id,
            MemberName = member.FullName,
            ProductId = productId,
            ProductName = "Synthetic withdraw product",
            PrincipalAmount = 100_000,
            Tenure = 6,
            InterestRate = 3.5m,
            InterestRatePeriod = "Month",
        });
        Assert.Equal(HttpStatusCode.Created, applicationResponse.StatusCode);
        var application = await applicationResponse.Content.ReadFromJsonAsync<LoanApplication>();
        Assert.NotNull(application);

        var withdrawResponse = await client.PostAsync($"/api/access/loan-applications/{application.Id}/withdraw", content: null);
        Assert.Equal(HttpStatusCode.NoContent, withdrawResponse.StatusCode);

        var saved = await client.GetFromJsonAsync<LoanApplication>($"/api/access/loan-applications/{application.Id}");
        Assert.NotNull(saved);
        Assert.Equal("Withdrawn", saved.Status);
        Assert.Equal("Withdrawn", saved.Stage);

        var repeatWithdraw = await client.PostAsync($"/api/access/loan-applications/{application.Id}/withdraw", content: null);
        Assert.Equal(HttpStatusCode.Conflict, repeatWithdraw.StatusCode);

        var rejectAfterWithdraw = await client.PostAsync($"/api/access/loan-applications/{application.Id}/reject", content: null);
        Assert.Equal(HttpStatusCode.Conflict, rejectAfterWithdraw.StatusCode);
    }

    [Fact]
    public async Task Loan_application_reject_returns_no_content_and_blocks_repeat()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid policyId;
        Guid productId;
        var branchId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId,
                "clients.view", "clients.edit", "loans.view", "loans.create", "loans.approve");
            policyId = await SeedMembershipPolicy(scope, institutionId);
            productId = Guid.NewGuid();
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Branches.Add(new Branch { Id = branchId, InstitutionId = institutionId, Name = "Test branch", Code = "TEST", IsActive = true });
            db.LoanProducts.Add(new LoanProduct
            {
                Id = productId,
                InstitutionId = institutionId,
                Name = "Synthetic reject product",
                Status = "Active",
                MinimumLoanAmount = 50_000,
                MaximumLoanAmount = 500_000,
                TenureMin = 1,
                TenureMax = 12,
                TenureUnit = "Months",
                InterestRate = 3.5m,
                InterestRatePeriod = "Month",
                InterestRateType = "Fixed",
                RepaymentStrategy = "Charges, Interest and Principal",
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var registration = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = branchId,
            ReferenceNo = "RJ-CLIENT-001",
            FullName = "Synthetic reject client",
            MembershipPolicyId = policyId,
            ProfileJson = "{\"kycDocuments\":[{\"type\":\"NationalId\",\"name\":\"synthetic-id.pdf\"}]}",
        });
        Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        var member = await registration.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(member);

        var kycApproval = await client.PostAsync($"/api/clients/{member.Id}/kyc/approve", content: null);
        Assert.Equal(HttpStatusCode.OK, kycApproval.StatusCode);

        var applicationResponse = await client.PostAsJsonAsync("/api/access/loan-applications", new LoanApplication
        {
            ClientId = member.Id,
            MemberName = member.FullName,
            ProductId = productId,
            ProductName = "Synthetic reject product",
            PrincipalAmount = 100_000,
            Tenure = 6,
            InterestRate = 3.5m,
            InterestRatePeriod = "Month",
        });
        Assert.Equal(HttpStatusCode.Created, applicationResponse.StatusCode);
        var application = await applicationResponse.Content.ReadFromJsonAsync<LoanApplication>();
        Assert.NotNull(application);

        var rejectResponse = await client.PostAsync($"/api/access/loan-applications/{application.Id}/reject", content: null);
        Assert.Equal(HttpStatusCode.NoContent, rejectResponse.StatusCode);

        var saved = await client.GetFromJsonAsync<LoanApplication>($"/api/access/loan-applications/{application.Id}");
        Assert.NotNull(saved);
        Assert.Equal("Rejected", saved.Status);
        Assert.Equal("Rejected", saved.Stage);

        var repeatReject = await client.PostAsync($"/api/access/loan-applications/{application.Id}/reject", content: null);
        Assert.Equal(HttpStatusCode.NoContent, repeatReject.StatusCode);
    }

    [Fact]
    public async Task Loan_application_cross_institution_returns_not_found()
    {
        var userId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        var otherInstitutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institutionId, "loans.view", "loans.approve");
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var otherAppId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanApplications.Add(new LoanApplication
            {
                Id = otherAppId,
                InstitutionId = otherInstitutionId,
                ClientId = Guid.NewGuid(),
                ProductId = Guid.NewGuid(),
                LoanOfficerId = Guid.NewGuid(),
                MemberName = "Other institution member",
            });
            await db.SaveChangesAsync();
        }

        var getResponse = await client.GetAsync($"/api/access/loan-applications/{otherAppId}");
        Assert.Equal(HttpStatusCode.NotFound, getResponse.StatusCode);

        var withdrawResponse = await client.PostAsync($"/api/access/loan-applications/{otherAppId}/withdraw", content: null);
        Assert.Equal(HttpStatusCode.NotFound, withdrawResponse.StatusCode);

        var rejectResponse = await client.PostAsync($"/api/access/loan-applications/{otherAppId}/reject", content: null);
        Assert.Equal(HttpStatusCode.NotFound, rejectResponse.StatusCode);
    }





    [Fact]
    public async Task Loan_application_duplicate_conversion_returns_existing_account()
    {
        var creatorId = Guid.NewGuid();
        var approverId = Guid.NewGuid();
        var institutionId = Guid.NewGuid();
        await using var app = CreateApp(Guid.NewGuid().ToString());
        Guid policyId;
        Guid productId;
        var branchId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, creatorId, institutionId,
                "clients.view", "clients.edit", "loans.view", "loans.create", "dashboard.members.view");
            await SeedUser(scope, approverId, institutionId,
                "loans.view", "loans.approve");
            policyId = await SeedMembershipPolicy(scope, institutionId);
            productId = Guid.NewGuid();
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Branches.Add(new Branch { Id = branchId, InstitutionId = institutionId, Name = "Test branch", Code = "TEST", IsActive = true });
            var incomeGroupId = Guid.NewGuid();
            var incomeLedgerId = Guid.NewGuid();
            db.CoaGroups.Add(new CoaGroup { Id = incomeGroupId, InstitutionId = institutionId, Name = "Interest Income", Code = "40", GroupType = "Income" });
            db.CoaLedgers.Add(new CoaLedger { Id = incomeLedgerId, InstitutionId = institutionId, GroupId = incomeGroupId, Code = "4001", Name = "Interest Income", IsActive = true });
            db.LoanProducts.Add(new LoanProduct
            {
                Id = productId,
                InstitutionId = institutionId,
                Name = "Synthetic dup product",
                Status = "Active",
                MinimumLoanAmount = 50_000,
                MaximumLoanAmount = 500_000,
                TenureMin = 1,
                TenureMax = 12,
                TenureUnit = "Months",
                InterestRate = 3.5m,
                InterestRatePeriod = "Month",
                InterestIncomeLedgerId = incomeLedgerId,
                InterestRateType = "Fixed",
                RepaymentStrategy = "Charges, Interest and Principal",
            });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", creatorId.ToString());

        var registration = await client.PostAsJsonAsync("/api/clients", new Client
        {
            BranchId = branchId,
            ReferenceNo = "DUP-CLIENT-001",
            FullName = "Synthetic dup client",
            MembershipPolicyId = policyId,
            ProfileJson = "{\"kycDocuments\":[{\"type\":\"NationalId\",\"name\":\"synthetic-id.pdf\"}]}",
        });
        Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        var member = await registration.Content.ReadFromJsonAsync<Client>();
        Assert.NotNull(member);

        var kycApproval = await client.PostAsync($"/api/clients/{member.Id}/kyc/approve", content: null);
        Assert.Equal(HttpStatusCode.OK, kycApproval.StatusCode);

        var applicationResponse = await client.PostAsJsonAsync("/api/access/loan-applications", new LoanApplication
        {
            ClientId = member.Id,
            MemberName = member.FullName,
            ProductId = productId,
            ProductName = "Synthetic dup product",
            PrincipalAmount = 100_000,
            Tenure = 6,
            InterestRate = 3.5m,
            InterestRatePeriod = "Month",
        });
        Assert.Equal(HttpStatusCode.Created, applicationResponse.StatusCode);
        var application = await applicationResponse.Content.ReadFromJsonAsync<LoanApplication>();
        Assert.NotNull(application);

        using var approverClient = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        approverClient.DefaultRequestHeaders.Add("X-Test-User", approverId.ToString());
        for (var stage = 0; stage < 4; stage += 1)
        {
            var stageApproval = await approverClient.PostAsync($"/api/access/loan-applications/{application.Id}/approve", content: null);
            Assert.Equal(HttpStatusCode.NoContent, stageApproval.StatusCode);
        }

        var firstCreation = await client.PostAsync($"/api/access/loan-applications/{application.Id}/create-loan-account", content: null);
        Assert.Equal(HttpStatusCode.OK, firstCreation.StatusCode);
        var firstLoan = await firstCreation.Content.ReadFromJsonAsync<LoanAccount>();
        Assert.NotNull(firstLoan);

        var secondCreation = await client.PostAsync($"/api/access/loan-applications/{application.Id}/create-loan-account", content: null);
        Assert.Equal(HttpStatusCode.OK, secondCreation.StatusCode);
        var secondLoan = await secondCreation.Content.ReadFromJsonAsync<LoanAccount>();
        Assert.NotNull(secondLoan);
        Assert.Equal(firstLoan.Id, secondLoan.Id);
    }

}

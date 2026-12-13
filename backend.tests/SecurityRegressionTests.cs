using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Aimscams.Enterprise.Api.Access;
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

/// <summary>
/// Regression coverage for authorization and security defects found during the
/// independent acceptance audit. All records and identities are synthetic.
/// </summary>
public class SecurityRegressionTests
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
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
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

    [Theory]
    [InlineData("list")]
    [InlineData("detail")]
    [InlineData("create")]
    public async Task Loan_endpoints_deny_a_user_without_persisted_grants(string operation)
    {
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", Guid.NewGuid().ToString());

        var response = operation switch
        {
            "list" => await client.GetAsync("/api/loans"),
            "detail" => await client.GetAsync($"/api/loans/{Guid.NewGuid()}"),
            "create" => await client.PostAsJsonAsync("/api/loans", new
            {
                InstitutionId = Guid.NewGuid(),
                ClientId = Guid.NewGuid(),
                PrincipalAmountMinor = 100000L,
                TermMonths = 12
            }),
            _ => throw new ArgumentOutOfRangeException(nameof(operation))
        };

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Loan_list_and_detail_are_isolated_to_the_users_institution()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var otherInstitution = Guid.NewGuid();
        var ownedLoanId = Guid.NewGuid();
        var foreignLoanId = Guid.NewGuid();

        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "loans.view");
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Loans.AddRange(
                new Loan
                {
                    Id = ownedLoanId,
                    InstitutionId = institution,
                    ClientId = Guid.NewGuid(),
                    PrincipalAmountMinor = 100000L,
                    TermMonths = 12
                },
                new Loan
                {
                    Id = foreignLoanId,
                    InstitutionId = otherInstitution,
                    ClientId = Guid.NewGuid(),
                    PrincipalAmountMinor = 200000L,
                    TermMonths = 24
                });
            await db.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var listResponse = await client.GetAsync("/api/loans");
        Assert.Equal(HttpStatusCode.OK, listResponse.StatusCode);
        var loans = await listResponse.Content.ReadFromJsonAsync<List<Loan>>();
        Assert.NotNull(loans);
        Assert.Single(loans);
        Assert.Equal(ownedLoanId, loans[0].Id);

        var foreignResponse = await client.GetAsync($"/api/loans/{foreignLoanId}");
        Assert.Equal(HttpStatusCode.NotFound, foreignResponse.StatusCode);

        var ownedResponse = await client.GetAsync($"/api/loans/{ownedLoanId}");
        Assert.Equal(HttpStatusCode.OK, ownedResponse.StatusCode);
    }

    [Fact]
    public async Task Loan_create_overrides_caller_supplied_institution()
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var attackerInstitution = Guid.NewGuid();

        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, "loans.create");
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsJsonAsync("/api/loans", new
        {
            InstitutionId = attackerInstitution,
            ClientId = Guid.NewGuid(),
            PrincipalAmountMinor = 100000L,
            TermMonths = 12
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var readScope = app.Services.CreateScope();
        var db = readScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var stored = Assert.Single(db.Loans.AsNoTracking().ToList());
        Assert.Equal(institution, stored.InstitutionId);
        Assert.NotEqual(attackerInstitution, stored.InstitutionId);
    }

    [Theory]
    [InlineData("create", "loans.view", HttpStatusCode.Forbidden)]
    [InlineData("create", "loans.create", HttpStatusCode.Created)]
    [InlineData("reject", "loans.edit", HttpStatusCode.Forbidden)]
    [InlineData("reject", "loans.approve", HttpStatusCode.NoContent)]
    public async Task Loan_application_writes_require_the_matching_permission(
        string operation, string permission, HttpStatusCode expected)
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var applicationId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var productId = Guid.NewGuid();

        await using var app = CreateApp(Guid.NewGuid().ToString());
        using (var scope = app.Services.CreateScope())
        {
            await SeedUser(scope, userId, institution, permission);
            if (expected is HttpStatusCode.Created or HttpStatusCode.NoContent)
            {
                var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
                db.Branches.Add(new Branch { Id = branchId, InstitutionId = institution, Name = "Test Branch", Code = "TEST", Region = "Mwanza", District = "Mwanza", IsActive = true });
                db.Clients.Add(new Client { Id = clientId, InstitutionId = institution, BranchId = branchId, MemberNo = "TEST-MEMBER-001", FullName = "Synthetic member", Status = "ACTIVE", KycStatus = "VERIFIED" });
                db.LoanProducts.Add(new LoanProduct { Id = productId, InstitutionId = institution, Name = "Synthetic product", Status = "Active", MinimumLoanAmount = 0m, MaximumLoanAmount = 100_000m, TenureMin = 1, TenureMax = 12, TenureUnit = "Months", InterestRate = 3.5m, InterestRateType = "Fixed", InterestRatePeriod = "Month", InterestRateCalculationMethod = "Reducing Balance With Equal Installment" });
                if (operation == "reject")
                    db.LoanApplications.Add(new LoanApplication { Id = applicationId, InstitutionId = institution, ClientId = clientId, ProductId = productId, LoanOfficerId = userId, MemberName = "Synthetic member" });
                await db.SaveChangesAsync();
            }
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = operation == "create"
            ? await client.PostAsJsonAsync("/api/access/loan-applications", new
            {
                ClientId = clientId,
                MemberName = "Synthetic member",
                ProductId = productId,
                ProductName = "Synthetic product",
                LoanOfficerId = Guid.NewGuid(),
                LoanOfficerName = "Synthetic officer",
                PrincipalAmount = 1000m,
                Tenure = 12
            })
            : await client.PostAsync($"/api/access/loan-applications/{applicationId}/reject", null);

        Assert.Equal(expected, response.StatusCode);
    }

    [Fact]
    public void Password_reset_grant_version_is_a_concurrency_token()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        using var db = new EnterpriseDbContext(options);
        var version = db.Model.FindEntityType(typeof(PasswordResetGrant))!
            .FindProperty(nameof(PasswordResetGrant.Version))!;

        Assert.True(version.IsConcurrencyToken);
    }

    [Fact]
    public async Task Password_reset_grant_detects_a_stale_concurrent_write()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var now = DateTimeOffset.UtcNow;
        var (grant, token) = PasswordResetGrant.Create(Guid.NewGuid(), now);
        db.PasswordResetGrants.Add(grant);
        await db.SaveChangesAsync();

        var staleVersion = grant.Version;
        Assert.True(grant.TryConsume(token, now));
        await db.SaveChangesAsync();

        var entry = db.Entry(grant);
        entry.Property(item => item.Version).OriginalValue = staleVersion;
        entry.Property(item => item.Consumed).IsModified = true;

        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => db.SaveChangesAsync());
    }

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    [Fact]
    public async Task Otp_verification_uses_the_injected_clock_for_expiry()
    {
        var issuedAt = DateTimeOffset.UtcNow;
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("otp-clock-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<EnterpriseDbContext>();

        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = "clock@example.invalid",
            NormalizedUserName = "CLOCK@EXAMPLE.INVALID",
            Email = "clock@example.invalid",
            EmailConfirmed = true,
            SecurityStamp = Guid.NewGuid().ToString(),
            LockoutEnabled = true
        };
        db.Users.Add(user);
        var key = new EmailChallengeKey(new byte[32]);
        var (challenge, code) = EmailChallenge.Create(user.Id, "sign-in", key.Value, issuedAt);
        db.EmailChallenges.Add(challenge);
        await db.SaveChangesAsync();

        var expiredClock = new FixedClock(issuedAt.AddMinutes(6));
        var service = new OtpVerificationService(
            users, db, new EmailChallengeVerifier(db), key,
            new AccountSecurityService(db), expiredClock);

        var result = await service.VerifyAsync(challenge.Id, code, CancellationToken.None);

        Assert.False(result.Accepted);
        Assert.Equal(OtpStatus.Rejected, result.Status);
    }
}

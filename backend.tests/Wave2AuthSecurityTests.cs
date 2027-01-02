using System.Diagnostics;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class Wave2AuthSecurityTests
{
    [Fact]
    public async Task Password_reset_start_returns_non_empty_opaque_guid_and_applies_floor_delay()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase("w2-reset-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<EnterpriseDbContext>();
        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var issuer = new EmailChallengeIssuer(db, new EmailChallengeKey(new byte[32]), new NullSender(), NullLogger<EmailChallengeIssuer>.Instance);
        var service = new PasswordResetService(users, db, new AccountSecurityService(db), issuer, TimeProvider.System, new PasswordResetTimingOptions(40, 60));

        var sw = Stopwatch.StartNew();
        var result = await service.StartAsync("does-not-exist@example.invalid", CancellationToken.None);
        sw.Stop();

        Assert.True(result.NotFound);
        Assert.NotEqual(Guid.Empty, result.ChallengeId);
        Assert.True(sw.ElapsedMilliseconds >= 30, $"Expected opaque floor delay, got {sw.ElapsedMilliseconds}ms");
    }

    [Fact]
    public async Task Login_does_not_expose_lockout_without_valid_password()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase("w2-login-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<EnterpriseDbContext>();
        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = "lock@example.invalid",
            Email = "lock@example.invalid",
            EmailConfirmed = true,
            LockoutEnabled = true
        };
        Assert.True((await users.CreateAsync(user, "Synthetic-Aa1!long")).Succeeded);

        var security = new AccountSecurityService(db);
        var issuer = new EmailChallengeIssuer(db, new EmailChallengeKey(new byte[32]), new NullSender(), NullLogger<EmailChallengeIssuer>.Instance);
        var login = new LoginService(users, security, issuer, new SignInPolicy(false));

        // 5 consecutive wrong passwords lock the account without disclosing LockedOut status.
        for (var i = 0; i < 5; i++)
        {
            var wrong = await login.StartAsync(user.Email, "Wrong-Password-1!", CancellationToken.None);
            Assert.Equal(LoginStatus.Rejected, wrong.Status);
        }

        Assert.True((await security.ReadAsync(user.Id, DateTimeOffset.UtcNow, CancellationToken.None)).IsLocked);

        // Wrong password while locked still returns Rejected (no account-lockout oracle).
        var lockedWrong = await login.StartAsync(user.Email, "Still-Wrong-1!", CancellationToken.None);
        Assert.Equal(LoginStatus.Rejected, lockedWrong.Status);

        // Correct password while locked returns LockedOut and blocks sign-in.
        var lockedCorrect = await login.StartAsync(user.Email, "Synthetic-Aa1!long", CancellationToken.None);
        Assert.Equal(LoginStatus.LockedOut, lockedCorrect.Status);
        Assert.False(lockedCorrect.Accepted);
    }

    [Theory]
    [InlineData("")]
    [InlineData("admin")]
    [InlineData("mfa")]
    [InlineData("SIGN-IN")]
    public async Task Otp_verification_rejects_disallowed_purpose(string purpose)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase("w2-otp-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<EnterpriseDbContext>();
        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var key = new EmailChallengeKey(new byte[32]);
        var otp = new OtpVerificationService(users, db, new EmailChallengeVerifier(db), key, new AccountSecurityService(db), TimeProvider.System);

        var result = await otp.VerifyAsync(Guid.NewGuid(), purpose, "123456", CancellationToken.None);
        Assert.Equal(OtpStatus.Rejected, result.Status);
    }

    [Fact]
    public void StaffSession_enforces_absolute_max_lifetime()
    {
        var start = new DateTimeOffset(2027, 1, 1, 0, 0, 0, TimeSpan.Zero);
        var session = StaffSession.Create(Guid.NewGuid(), start);

        // Slide repeatedly every 12 hours (within the 24h inactivity window) until just before absolute expiry.
        for (var step = 1; step <= 13; step++)
        {
            var now = start.AddHours(step * 12);
            Assert.Equal(SessionState.Active, session.Evaluate(now));
            session.Touch(now);
            Assert.True(session.ExpiresAt <= start + StaffSession.AbsoluteLifetimeLimit);
        }

        Assert.Equal(start + StaffSession.AbsoluteLifetimeLimit, session.ExpiresAt);
        Assert.Equal(SessionState.Expired, session.Evaluate(start + StaffSession.AbsoluteLifetimeLimit));
    }

    [Fact]
    public void IdentityOptions_enforce_password_complexity_and_unique_email()
    {
        using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase("w2-opts-" + Guid.NewGuid()));
            }));

        using var scope = factory.Services.CreateScope();
        var options = scope.ServiceProvider.GetRequiredService<IOptions<IdentityOptions>>().Value;

        Assert.Equal(12, options.Password.RequiredLength);
        Assert.True(options.Password.RequireDigit);
        Assert.True(options.Password.RequireLowercase);
        Assert.True(options.Password.RequireUppercase);
        Assert.True(options.Password.RequireNonAlphanumeric);
        Assert.Equal(4, options.Password.RequiredUniqueChars);
        Assert.True(options.User.RequireUniqueEmail);
    }

    private sealed class NullSender : IEmailSender
    {
        public Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken, string? htmlBody = null) =>
            Task.CompletedTask;
    }
}

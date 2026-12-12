using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.InMemory;
using Microsoft.Extensions.DependencyInjection;
using System.Net.Http.Json;

namespace Aimscams.Enterprise.Api.Tests;

public class LoginEndpointTests
{
    [Fact]
    public async Task Repeated_incorrect_passwords_lock_the_account()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("lockout-test-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<EnterpriseDbContext>();
        services.AddTransient<IEmailSender, CapturedSender>();

        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = "lockout@example.invalid",
            Email = "lockout@example.invalid",
            EmailConfirmed = true,
            LockoutEnabled = true
        };
        Assert.True((await users.CreateAsync(user, "Synthetic-Aa1!long")).Succeeded);
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var mailer = scope.ServiceProvider.GetRequiredService<IEmailSender>();
        var key = new EmailChallengeKey(new byte[32]);
        var security = new AccountSecurityService(db);
        var issuer = new EmailChallengeIssuer(db, key, mailer, Microsoft.Extensions.Logging.Abstractions.NullLogger<EmailChallengeIssuer>.Instance);
        var login = new LoginService(users, security, issuer, new SignInPolicy(false));

        for (var attempt = 0; attempt < 5; attempt++)
        {
            Assert.False((await login.StartAsync(user.Email, "wrong password", CancellationToken.None)).Accepted);
        }

        var securityState = await security.ReadAsync(user.Id, DateTimeOffset.UtcNow, CancellationToken.None);
        Assert.True(securityState.IsLocked);
        Assert.False((await login.StartAsync(user.Email, "Synthetic-Aa1!long", CancellationToken.None)).Accepted);
    }

    [Fact]
    public async Task Valid_credentials_create_a_challenge_and_send_an_otp()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("login-test-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<EnterpriseDbContext>();
        services.AddTransient<IEmailSender, CapturedSender>();

        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var mailer = (CapturedSender)scope.ServiceProvider.GetRequiredService<IEmailSender>();
        var key = new EmailChallengeKey(new byte[32]);
        var security = new AccountSecurityService(db);
        var issuer = new EmailChallengeIssuer(db, key, mailer, Microsoft.Extensions.Logging.Abstractions.NullLogger<EmailChallengeIssuer>.Instance);
        var login = new LoginService(users, security, issuer, new SignInPolicy(false));

        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = "synthetic@example.invalid",
            NormalizedUserName = "SYNTHETIC@EXAMPLE.INVALID",
            NormalizedEmail = "SYNTHETIC@EXAMPLE.INVALID",
            Email = "synthetic@example.invalid",
            EmailConfirmed = true,
            SecurityStamp = Guid.NewGuid().ToString(),
            LockoutEnabled = true
        };
        var hasher = new PasswordHasher<StaffUser>();
        user.PasswordHash = hasher.HashPassword(user, "Synthetic-Aa1!long");
        db.Users.Add(user);
        await db.SaveChangesAsync();

        Assert.False((await login.StartAsync("synthetic@example.invalid", "wrong password", CancellationToken.None)).Accepted);
        Assert.Equal(1, (await security.ReadAsync(user.Id, DateTimeOffset.UtcNow, CancellationToken.None)).PasswordFailures);
        var result = await login.StartAsync("synthetic@example.invalid", "Synthetic-Aa1!long", CancellationToken.None);

        Assert.True(result.Accepted);
        Assert.Equal(0, (await security.ReadAsync(user.Id, DateTimeOffset.UtcNow, CancellationToken.None)).PasswordFailures);
        Assert.NotEqual(Guid.Empty, result.ChallengeId);
        Assert.NotNull(mailer.Message);
        Assert.Contains("Two-Factor Authentication Code", mailer.Message!.Value.Subject);
        Assert.Contains("Two-Factor Authentication Code:", mailer.Message!.Value.Body);
        var challenge = await db.EmailChallenges.SingleAsync();
        Assert.Equal(user.Id, challenge.UserId);
        Assert.Equal("sign-in", challenge.Purpose);
        Assert.False(challenge.Consumed);

        Assert.True((await users.SetLockoutEnabledAsync(user, false)).Succeeded);
        Assert.False((await login.StartAsync("synthetic@example.invalid", "Synthetic-Aa1!long", CancellationToken.None)).Accepted);
        Assert.Single(await db.EmailChallenges.ToListAsync());
    }

    private sealed class CapturedSender : IEmailSender
    {
        public (string Recipient, string Subject, string Body)? Message { get; private set; }
        public Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken, string? htmlBody = null)
        {
            Message = (recipient, subject, body);
            return Task.CompletedTask;
        }
    }
}

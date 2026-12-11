using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.InMemory;
using Microsoft.Extensions.DependencyInjection;
using System.Net.Http.Json;

namespace Aimscams.Enterprise.Api.Tests;

public class OtpVerificationEndpointTests
{
    [Fact]
    public async Task Exhausted_challenge_does_not_increment_account_failures_again()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("otp-exhausted-" + Guid.NewGuid()));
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
            UserName = "synthetic@example.invalid",
            NormalizedUserName = "SYNTHETIC@EXAMPLE.INVALID",
            Email = "synthetic@example.invalid",
            EmailConfirmed = true,
            SecurityStamp = Guid.NewGuid().ToString(),
            LockoutEnabled = true
        };
        db.Users.Add(user);
        var key = new EmailChallengeKey(new byte[32]);
        var (challenge, code) = EmailChallenge.Create(user.Id, "sign-in", key.Value, DateTimeOffset.UtcNow);
        for (var attempt = 0; attempt < 5; attempt++)
        {
            Assert.False(challenge.TryConsume("invalid", key.Value, DateTimeOffset.UtcNow));
        }
        db.EmailChallenges.Add(challenge);
        await db.SaveChangesAsync();
        var service = new OtpVerificationService(users, db, new EmailChallengeVerifier(db), key, new AccountSecurityService(db), TimeProvider.System);

        Assert.False((await service.VerifyAsync(challenge.Id, code, CancellationToken.None)).Accepted);
        Assert.Equal(0, (await new AccountSecurityService(db).ReadAsync(user.Id, DateTimeOffset.UtcNow, CancellationToken.None)).OtpFailures);
    }

    [Fact]
    public async Task Expired_challenge_does_not_increment_account_failures()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("otp-expired-" + Guid.NewGuid()));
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
            UserName = "synthetic@example.invalid",
            NormalizedUserName = "SYNTHETIC@EXAMPLE.INVALID",
            Email = "synthetic@example.invalid",
            EmailConfirmed = true,
            SecurityStamp = Guid.NewGuid().ToString(),
            LockoutEnabled = true
        };
        db.Users.Add(user);
        var key = new EmailChallengeKey(new byte[32]);
        var (challenge, code) = EmailChallenge.Create(user.Id, "sign-in", key.Value, DateTimeOffset.UtcNow.AddHours(-1));
        db.EmailChallenges.Add(challenge);
        await db.SaveChangesAsync();
        var service = new OtpVerificationService(users, db, new EmailChallengeVerifier(db), key, new AccountSecurityService(db), TimeProvider.System);

        Assert.False((await service.VerifyAsync(challenge.Id, code, CancellationToken.None)).Accepted);
        Assert.Equal(0, (await new AccountSecurityService(db).ReadAsync(user.Id, DateTimeOffset.UtcNow, CancellationToken.None)).OtpFailures);
    }

    [Fact]
    public async Task Password_reset_challenge_cannot_authenticate_a_sign_in()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("otp-purpose-" + Guid.NewGuid()));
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
            UserName = "synthetic@example.invalid",
            NormalizedUserName = "SYNTHETIC@EXAMPLE.INVALID",
            Email = "synthetic@example.invalid",
            EmailConfirmed = true,
            LockoutEnabled = true
        };
        db.Users.Add(user);
        var key = new EmailChallengeKey(new byte[32]);
        var (challenge, code) = EmailChallenge.Create(user.Id, "password-reset", key.Value, DateTimeOffset.UtcNow);
        db.EmailChallenges.Add(challenge);
        await db.SaveChangesAsync();
        var service = new OtpVerificationService(users, db, new EmailChallengeVerifier(db), key, new AccountSecurityService(db), TimeProvider.System);

        var result = await service.VerifyAsync(challenge.Id, code, CancellationToken.None);

        Assert.False(result.Accepted);
        Assert.False(challenge.Consumed);
    }

    [Fact]
    public async Task Correct_otp_is_accepted_once()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("otp-test-" + Guid.NewGuid()));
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
        var verifier = new EmailChallengeVerifier(db);
        var otpService = new OtpVerificationService(users, db, verifier, key, new AccountSecurityService(db), TimeProvider.System);

        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = "synthetic@example.invalid",
            NormalizedUserName = "SYNTHETIC@EXAMPLE.INVALID",
            NormalizedEmail = "SYNTHETIC@EXAMPLE.INVALID",
            Email = "synthetic@example.invalid",
            EmailConfirmed = true,
            LockoutEnabled = true
        };
        var hasher = new PasswordHasher<StaffUser>();
        user.PasswordHash = hasher.HashPassword(user, "Synthetic-Aa1!long");
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var loginResult = await login.StartAsync("synthetic@example.invalid", "Synthetic-Aa1!long", CancellationToken.None);
        Assert.True(loginResult.Accepted);

        var challenge = await db.EmailChallenges.SingleAsync();
        var code = ExtractCode(mailer.Message!.Value.Body);

        var first = await otpService.VerifyAsync(loginResult.ChallengeId, code, CancellationToken.None);
        Assert.True(first.Accepted);

        var second = await otpService.VerifyAsync(loginResult.ChallengeId, code, CancellationToken.None);
        Assert.False(second.Accepted);
    }

    private static string ExtractCode(string body)
    {
        var digits = new string(body.Where(char.IsDigit).ToArray());
        return digits[^6..];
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

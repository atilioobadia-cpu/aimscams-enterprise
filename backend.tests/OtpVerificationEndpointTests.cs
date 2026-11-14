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
        var login = new LoginService(users, db, mailer, key);
        var verifier = new EmailChallengeVerifier(db);
        var otpService = new OtpVerificationService(users, db, verifier, key);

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
        public Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken)
        {
            Message = (recipient, subject, body);
            return Task.CompletedTask;
        }
    }
}

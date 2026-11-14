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
        var login = new LoginService(users, db, mailer, key);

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

        var result = await login.StartAsync("synthetic@example.invalid", "Synthetic-Aa1!long", CancellationToken.None);

        Assert.True(result.Accepted);
        Assert.NotEqual(Guid.Empty, result.ChallengeId);
        Assert.NotNull(mailer.Message);
        Assert.Contains("sign-in code", mailer.Message!.Value.Subject);
        var challenge = await db.EmailChallenges.SingleAsync();
        Assert.Equal(user.Id, challenge.UserId);
        Assert.Equal("sign-in", challenge.Purpose);
        Assert.False(challenge.Consumed);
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

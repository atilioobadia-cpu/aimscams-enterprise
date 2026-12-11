using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.InMemory;
using Microsoft.Extensions.DependencyInjection;

namespace Aimscams.Enterprise.Api.Tests;

public class DevelopmentSignInTests
{
    [Fact]
    public async Task Bypassed_sign_in_accepts_a_password_without_issuing_an_otp()
    {
        var fixture = await CreateFixtureAsync(new SignInPolicy(true));

        var result = await fixture.Login.StartAsync(
            fixture.User.Email!, "Synthetic-Aa1!long", CancellationToken.None);

        Assert.True(result.Accepted);
        Assert.Equal(Guid.Empty, result.ChallengeId);
        Assert.Equal(fixture.User.Id, result.UserId);
        Assert.Empty(await fixture.Db.EmailChallenges.ToListAsync());
        Assert.Null(fixture.Mailer.Message);
    }

    [Fact]
    public async Task Standard_sign_in_still_issues_an_otp_challenge()
    {
        var fixture = await CreateFixtureAsync(new SignInPolicy(false));

        var result = await fixture.Login.StartAsync(
            fixture.User.Email!, "Synthetic-Aa1!long", CancellationToken.None);

        Assert.True(result.Accepted);
        Assert.NotEqual(Guid.Empty, result.ChallengeId);
        Assert.Equal(fixture.User.Id, result.UserId);
        Assert.Single(await fixture.Db.EmailChallenges.ToListAsync());
        Assert.NotNull(fixture.Mailer.Message);
    }

    [Fact]
    public void Session_slides_for_24_hours_then_expires_without_activity()
    {
        var start = DateTimeOffset.Parse("2026-01-01T00:00:00.000Z");
        var session = StaffSession.Create(Guid.NewGuid(), start);

        Assert.Equal(SessionState.Active, session.Evaluate(start.AddMinutes(10)));
        Assert.Equal(SessionState.Active, session.Evaluate(start.AddHours(23).AddMinutes(59)));

        session.Touch(start.AddHours(23).AddMinutes(59));

        Assert.Equal(SessionState.Active, session.Evaluate(start.AddHours(47).AddMinutes(59).AddSeconds(-1)));
        Assert.Equal(SessionState.Expired, session.Evaluate(start.AddHours(47).AddMinutes(59)));
    }

    private static async Task<Fixture> CreateFixtureAsync(SignInPolicy policy)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("development-sign-in-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<EnterpriseDbContext>();
        services.AddTransient<IEmailSender, CapturedSender>();

        await using var provider = services.BuildServiceProvider();
        var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var mailer = (CapturedSender)scope.ServiceProvider.GetRequiredService<IEmailSender>();

        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = "dev-signin@example.invalid",
            NormalizedUserName = "DEV-SIGNIN@EXAMPLE.INVALID",
            NormalizedEmail = "DEV-SIGNIN@EXAMPLE.INVALID",
            Email = "dev-signin@example.invalid",
            EmailConfirmed = true,
            SecurityStamp = Guid.NewGuid().ToString(),
            LockoutEnabled = true
        };
        user.PasswordHash = new PasswordHasher<StaffUser>().HashPassword(user, "Synthetic-Aa1!long");
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var key = new EmailChallengeKey(new byte[32]);
        var security = new AccountSecurityService(db);
        var issuer = new EmailChallengeIssuer(
            db, key, mailer, Microsoft.Extensions.Logging.Abstractions.NullLogger<EmailChallengeIssuer>.Instance);
        var login = new LoginService(users, security, issuer, policy);

        return new Fixture(db, mailer, login, user);
    }

    private sealed record Fixture(
        EnterpriseDbContext Db,
        CapturedSender Mailer,
        LoginService Login,
        StaffUser User);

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

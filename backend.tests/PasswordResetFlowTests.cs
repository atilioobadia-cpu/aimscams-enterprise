using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace Aimscams.Enterprise.Api.Tests;

public class PasswordResetFlowTests
{
    [Fact]
    public async Task Full_reset_flow_succeeds()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDataProtection();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("reset-flow-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<EnterpriseDbContext>()
            .AddDefaultTokenProviders();

        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var mailer = new CapturedSender();
        var key = new EmailChallengeKey(new byte[32]);
        var security = new AccountSecurityService(db);
        var issuer = new EmailChallengeIssuer(db, key, mailer, NullLogger<EmailChallengeIssuer>.Instance);
        var reset = new PasswordResetService(users, db, security, issuer, TimeProvider.System);

        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = "test@example.invalid",
            NormalizedUserName = "TEST@EXAMPLE.INVALID",
            Email = "test@example.invalid",
            NormalizedEmail = "TEST@EXAMPLE.INVALID",
            EmailConfirmed = true,
            SecurityStamp = Guid.NewGuid().ToString(),
            LockoutEnabled = true
        };
        var hasher = new PasswordHasher<StaffUser>();
        user.PasswordHash = hasher.HashPassword(user, "OldPass-1!");
        db.Users.Add(user);
        await db.SaveChangesAsync();

        // Start
        var start = await reset.StartAsync(user.Email, CancellationToken.None);
        Assert.False(start.RateLimited);
        Assert.False(start.DeliveryFailed);
        Assert.NotEqual(Guid.Empty, start.ChallengeId);

        // Extract OTP code from captured email
        var body = mailer.Message!.Value.Body;
        var code = new string(body.Where(char.IsDigit).ToArray())[^6..];

        // Verify
        var verify = await reset.VerifyAsync(start.ChallengeId, code, CancellationToken.None);
        if (!verify.Accepted) throw new Exception($"Verify failed. Code extracted: {code}. Body: {body}");
        Assert.NotNull(verify.Token);

        // Complete
        var complete = await reset.CompleteAsync(verify.Token!, "NewPass-2!", CancellationToken.None);
        Assert.True(complete.Accepted, $"Complete failed: {complete.Error}");

        // Old password rejected, new accepted
        var reloaded = await users.FindByIdAsync(user.Id.ToString());
        Assert.False(await users.CheckPasswordAsync(reloaded!, "OldPass-1!"));
        Assert.True(await users.CheckPasswordAsync(reloaded!, "NewPass-2!"));
    }

    [Fact]
    public async Task A_rejected_password_does_not_burn_the_reset_grant()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDataProtection();
        services.AddDbContext<EnterpriseDbContext>(options =>
            options.UseInMemoryDatabase("reset-retry-" + Guid.NewGuid()));
        services.AddIdentityCore<StaffUser>().AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<EnterpriseDbContext>()
            .AddDefaultTokenProviders();

        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var mailer = new CapturedSender();
        var key = new EmailChallengeKey(new byte[32]);
        var security = new AccountSecurityService(db);
        var issuer = new EmailChallengeIssuer(db, key, mailer, NullLogger<EmailChallengeIssuer>.Instance);
        var reset = new PasswordResetService(users, db, security, issuer, TimeProvider.System);

        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = "retry@example.invalid",
            NormalizedUserName = "RETRY@EXAMPLE.INVALID",
            Email = "retry@example.invalid",
            NormalizedEmail = "RETRY@EXAMPLE.INVALID",
            EmailConfirmed = true,
            SecurityStamp = Guid.NewGuid().ToString(),
            LockoutEnabled = true
        };
        user.PasswordHash = new PasswordHasher<StaffUser>().HashPassword(user, "OldPass-1!");
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var start = await reset.StartAsync(user.Email, CancellationToken.None);
        var body = mailer.Message!.Value.Body;
        var code = new string(body.Where(char.IsDigit).ToArray())[^6..];
        var verify = await reset.VerifyAsync(start.ChallengeId, code, CancellationToken.None);
        Assert.True(verify.Accepted);

        var rejected = await reset.CompleteAsync(verify.Token!, "weak", CancellationToken.None);
        Assert.False(rejected.Accepted);
        Assert.False(string.IsNullOrWhiteSpace(rejected.Error));

        var retry = await reset.CompleteAsync(verify.Token!, "NewPass-2!", CancellationToken.None);
        Assert.True(retry.Accepted, $"Retry failed: {retry.Error}");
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

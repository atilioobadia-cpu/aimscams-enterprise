using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.FileProviders;

namespace Aimscams.Enterprise.Api.Tests;

public class UserInvitationTests
{
    private static (UserInvitationService Service, EnterpriseDbContext Db, CapturingEmailSender Mailer) CreateHarness()
    {
        var services = new ServiceCollection();
        var dbName = Guid.NewGuid().ToString();
        services.AddDataProtection();
        services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase(dbName));
        services.AddIdentityCore<StaffUser>(options =>
            {
                options.Password.RequiredLength = 12;
                options.Password.RequireDigit = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireNonAlphanumeric = true;
                options.Password.RequiredUniqueChars = 4;
            })
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<EnterpriseDbContext>()
            .AddDefaultTokenProviders();

        var provider = services.BuildServiceProvider();
        var db = provider.GetRequiredService<EnterpriseDbContext>();
        var userManager = provider.GetRequiredService<UserManager<StaffUser>>();
        var roleManager = provider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var mailer = new CapturingEmailSender();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Frontend:BaseUrl"] = "https://cams.mfsl.co.tz",
            })
            .Build();
        var env = new StubHostEnvironment { EnvironmentName = Environments.Production };

        var service = new UserInvitationService(
            userManager,
            roleManager,
            db,
            mailer,
            TimeProvider.System,
            NullLogger<UserInvitationService>.Instance,
            config,
            env);

        return (service, db, mailer);
    }

    [Fact]
    public async Task ResendAsync_sends_invitation_for_pending_unconfirmed_user()
    {
        var (service, db, mailer) = CreateHarness();
        var institutionId = Guid.NewGuid();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = "pending@mfsl.co.tz",
            NormalizedUserName = "PENDING@MFSL.CO.TZ",
            Email = "pending@mfsl.co.tz",
            NormalizedEmail = "PENDING@MFSL.CO.TZ",
            EmailConfirmed = false,
            IsDisabled = false,
            LockoutEnabled = true,
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        await service.ResendAsync(institutionId, user.Id, CancellationToken.None);

        Assert.Single(mailer.Sent);
        Assert.Equal("pending@mfsl.co.tz", mailer.Sent[0].Recipient);
        Assert.Contains("https://cams.mfsl.co.tz/accept-invitation#token=", mailer.Sent[0].Body);
        Assert.Single(await db.UserInvitations.ToListAsync());
    }

    [Fact]
    public async Task ResendAsync_sends_invitation_for_active_confirmed_user()
    {
        var (service, db, mailer) = CreateHarness();
        var institutionId = Guid.NewGuid();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = "it@mfsl.co.tz",
            NormalizedUserName = "IT@MFSL.CO.TZ",
            Email = "it@mfsl.co.tz",
            NormalizedEmail = "IT@MFSL.CO.TZ",
            EmailConfirmed = true,
            IsDisabled = false,
            LockoutEnabled = true,
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        await service.ResendAsync(institutionId, user.Id, CancellationToken.None);

        Assert.Single(mailer.Sent);
        Assert.Equal("it@mfsl.co.tz", mailer.Sent[0].Recipient);
        Assert.Contains("https://cams.mfsl.co.tz/accept-invitation#token=", mailer.Sent[0].Body);
        Assert.Single(await db.UserInvitations.ToListAsync());
    }

    [Fact]
    public async Task ResendAsync_rejects_disabled_user()
    {
        var (service, db, mailer) = CreateHarness();
        var institutionId = Guid.NewGuid();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = "disabled@mfsl.co.tz",
            NormalizedUserName = "DISABLED@MFSL.CO.TZ",
            Email = "disabled@mfsl.co.tz",
            NormalizedEmail = "DISABLED@MFSL.CO.TZ",
            EmailConfirmed = false,
            IsDisabled = true,
            LockoutEnabled = true,
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.ResendAsync(institutionId, user.Id, CancellationToken.None));
        Assert.Empty(mailer.Sent);
    }

    [Fact]
    public async Task AcceptWithResultAsync_weak_password_preserves_invitation_and_allows_retry_with_strong_password()
    {
        var (service, db, _) = CreateHarness();
        var institutionId = Guid.NewGuid();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = "it@mfsl.co.tz",
            NormalizedUserName = "IT@MFSL.CO.TZ",
            Email = "it@mfsl.co.tz",
            NormalizedEmail = "IT@MFSL.CO.TZ",
            EmailConfirmed = true,
            IsDisabled = false,
            LockoutEnabled = true,
            SecurityStamp = Guid.NewGuid().ToString("N").ToUpperInvariant(),
        };
        db.Users.Add(user);
        var (invitation, token) = UserInvitation.Create(user.Id, DateTimeOffset.UtcNow);
        db.UserInvitations.Add(invitation);
        await db.SaveChangesAsync();

        // 1. Weak password fails with explicit policy error AND does NOT burn token.
        var weak = await service.AcceptWithResultAsync(token, "short", CancellationToken.None);
        Assert.False(weak.Succeeded);
        Assert.NotNull(weak.Error);
        Assert.NotEqual("Invalid or expired invitation.", weak.Error);
        Assert.Contains("12", weak.Error);
        Assert.Null((await db.UserInvitations.FindAsync(invitation.Id))!.ConsumedAt);

        // 2. Retry with the SAME token and a strong password succeeds and consumes token.
        var strong = await service.AcceptWithResultAsync(token, "StrongPass!2027", CancellationToken.None);
        Assert.True(strong.Succeeded);
        Assert.Null(strong.Error);
        var savedUser = await db.Users.FindAsync(user.Id);
        Assert.True(savedUser!.EmailConfirmed);
        Assert.NotNull(savedUser.PasswordHash);
        Assert.NotNull((await db.UserInvitations.FindAsync(invitation.Id))!.ConsumedAt);

        // 3. Reusing the consumed token fails cleanly.
        var reused = await service.AcceptWithResultAsync(token, "AnotherStrong!2027", CancellationToken.None);
        Assert.False(reused.Succeeded);
        Assert.Equal("Invalid or expired invitation.", reused.Error);
    }

    private sealed class CapturingEmailSender : IEmailSender
    {
        public List<(string Recipient, string Subject, string Body)> Sent { get; } = [];
        public Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken, string? htmlBody = null)
        {
            Sent.Add((recipient, subject, body));
            return Task.CompletedTask;
        }
    }

    private sealed class StubHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Production;
        public string ApplicationName { get; set; } = "Aimscams.Enterprise.Api";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}

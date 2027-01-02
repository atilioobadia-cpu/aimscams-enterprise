using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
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
        services.AddDbContext<EnterpriseDbContext>(o => o.UseInMemoryDatabase(dbName));
        services.AddIdentityCore<StaffUser>()
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<EnterpriseDbContext>();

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

using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

// Resolve IEmailSender to our custom interface, not ASP.NET Identity's generic one
using IEmailSender = Aimscams.Enterprise.Api.Messaging.IEmailSender;

namespace Aimscams.Enterprise.Api.Access;

public sealed class LoginService(
    UserManager<StaffUser> users,
    EnterpriseDbContext db,
    IEmailSender mailer,
    EmailChallengeKey key)
{
    public async Task<LoginResult> StartAsync(string email, string password, CancellationToken cancellationToken)
    {
        var user = await users.FindByEmailAsync(email);
        if (user is null ||
            user.IsDisabled ||
            !user.EmailConfirmed ||
            !user.LockoutEnabled ||
            await users.IsLockedOutAsync(user))
        {
            return LoginResult.Rejected;
        }

        if (!await users.CheckPasswordAsync(user, password))
        {
            await users.AccessFailedAsync(user);
            return LoginResult.Rejected;
        }
        if (!(await users.ResetAccessFailedCountAsync(user)).Succeeded)
        {
            return LoginResult.Rejected;
        }

        var (challenge, code) = EmailChallenge.Create(user.Id, "sign-in", key.Value, DateTimeOffset.UtcNow);
        db.EmailChallenges.Add(challenge);
        await db.SaveChangesAsync(cancellationToken);
        await mailer.SendAsync(user.Email!, "CAMS sign-in code", $"Your CAMS sign-in code is {code}. It expires in five minutes.", cancellationToken);

        return new LoginResult(challenge.Id, true);
    }
}

public sealed record LoginResult(Guid ChallengeId, bool Accepted)
{
    public static LoginResult Rejected { get; } = new(Guid.Empty, false);
}

public sealed class EmailChallengeKey(byte[] value)
{
    public byte[] Value { get; } = value.Length >= 32
        ? value
        : throw new ArgumentException("The OTP verifier key must be at least 32 bytes.");
}

using Microsoft.AspNetCore.Identity;

namespace Aimscams.Enterprise.Api.Access;

public enum LoginStatus
{
    Accepted,
    Rejected,
    LockedOut,
    Throttled,
    DeliveryFailed
}

public sealed record LoginResult(
    LoginStatus Status,
    Guid ChallengeId = default,
    DateTimeOffset? LockedUntil = null,
    int RetryAfterSeconds = 0,
    Guid UserId = default)
{
    public bool Accepted => Status == LoginStatus.Accepted;
    public static LoginResult Rejected { get; } = new(LoginStatus.Rejected);

    public static LoginResult Locked(LockoutOutcome outcome, DateTimeOffset now) =>
        new(LoginStatus.LockedOut,
            LockedUntil: outcome.LockedUntil,
            RetryAfterSeconds: outcome.RetryAfterSeconds(now));
}

public sealed class LoginService(
    UserManager<StaffUser> users,
    AccountSecurityService security,
    EmailChallengeIssuer issuer,
    SignInPolicy signInPolicy)
{
    public async Task<LoginResult> StartAsync(
        string email, string password, CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        var user = await users.FindByEmailAsync((email ?? "").Trim());
        if (user is null ||
            user.IsDisabled ||
            !user.EmailConfirmed ||
            !user.LockoutEnabled)
        {
            return LoginResult.Rejected;
        }

        var lockout = await security.ReadAsync(user.Id, now, cancellationToken);
        if (lockout.IsLocked)
        {
            return LoginResult.Locked(lockout, now);
        }

        if (!await users.CheckPasswordAsync(user, password ?? ""))
        {
            lockout = await security.RegisterFailureAsync(
                user.Id, AuthFactor.Password, now, cancellationToken);
            return lockout.IsLocked ? LoginResult.Locked(lockout, now) : LoginResult.Rejected;
        }

        await security.RegisterSuccessAsync(user.Id, AuthFactor.Password, now, cancellationToken);

        if (signInPolicy.SkipSignInOtp)
        {
            return new LoginResult(LoginStatus.Accepted, UserId: user.Id);
        }

        var issued = await issuer.IssueAsync(user, "sign-in", now, cancellationToken);
        if (issued.RateLimited)
        {
            return new LoginResult(LoginStatus.Throttled);
        }

        if (issued.DeliveryFailed || issued.Challenge is null)
        {
            return new LoginResult(LoginStatus.DeliveryFailed);
        }

        return new LoginResult(LoginStatus.Accepted, issued.Challenge.Id, UserId: user.Id);
    }
}

public sealed class EmailChallengeKey(byte[] value)
{
    public byte[] Value { get; } = value.Length >= 32
        ? value
        : throw new ArgumentException("The OTP verifier key must be at least 32 bytes.");
}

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
    private static readonly StaffUser DummyUser = new() { UserName = "dummy@example.invalid" };
    private static readonly string DummyPasswordHash =
        new PasswordHasher<StaffUser>().HashPassword(DummyUser, "Dummy-Timing-Equalization-P@ssw0rd!2027");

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
            // Equalize PBKDF2 work when an account is missing or ineligible.
            new PasswordHasher<StaffUser>().VerifyHashedPassword(DummyUser, DummyPasswordHash, password ?? "");
            return LoginResult.Rejected;
        }

        var lockout = await security.ReadAsync(user.Id, now, cancellationToken);
        var passwordValid = await users.CheckPasswordAsync(user, password ?? "");

        if (lockout.IsLocked)
        {
            // Only disclose lockout state when the caller proves knowledge of the password.
            return passwordValid ? LoginResult.Locked(lockout, now) : LoginResult.Rejected;
        }

        if (!passwordValid)
        {
            await security.RegisterFailureAsync(
                user.Id, AuthFactor.Password, now, cancellationToken);
            return LoginResult.Rejected;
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

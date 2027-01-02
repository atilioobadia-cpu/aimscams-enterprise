using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public enum OtpStatus
{
    Accepted,
    Rejected,
    LockedOut
}

public sealed record OtpVerificationResult(
    OtpStatus Status,
    Guid UserId = default,
    string Purpose = "",
    DateTimeOffset? LockedUntil = null,
    int RetryAfterSeconds = 0)
{
    public bool Accepted => Status == OtpStatus.Accepted;
    public static OtpVerificationResult Rejected { get; } = new(OtpStatus.Rejected);
}

/// <summary>
/// Verifies an email OTP for a specific purpose. Challenges are single-use,
/// purpose-bound and capped at five attempts; account-level failures are recorded
/// in the shared persistent lockout state.
/// </summary>
public sealed class OtpVerificationService(
    UserManager<StaffUser> users,
    EnterpriseDbContext db,
    EmailChallengeVerifier verifier,
    EmailChallengeKey key,
    AccountSecurityService security,
    TimeProvider clock)
{
    public Task<OtpVerificationResult> VerifyAsync(
        Guid challengeId, string code, CancellationToken cancellationToken) =>
        VerifyAsync(challengeId, "sign-in", code, cancellationToken);

    public async Task<OtpVerificationResult> VerifyAsync(
        Guid challengeId, string purpose, string code, CancellationToken cancellationToken)
    {
        if (purpose is not ("sign-in" or "password-reset"))
        {
            return OtpVerificationResult.Rejected;
        }

        var challenge = await db.EmailChallenges.FindAsync([challengeId], cancellationToken);
        if (challenge is null || challenge.Consumed || challenge.Purpose != purpose)
        {
            return OtpVerificationResult.Rejected;
        }

        var user = await users.FindByIdAsync(challenge.UserId.ToString());
        if (user is null || user.IsDisabled || !user.EmailConfirmed || !user.LockoutEnabled)
        {
            return OtpVerificationResult.Rejected;
        }

        var now = clock.GetUtcNow();
        var lockout = await security.ReadAsync(user.Id, now, cancellationToken);
        if (lockout.IsLocked)
        {
            return new OtpVerificationResult(
                OtpStatus.LockedOut, default, purpose, lockout.LockedUntil,
                lockout.RetryAfterSeconds(now));
        }

        if (challenge.Attempts >= 5 || now >= challenge.ExpiresAt)
        {
            return OtpVerificationResult.Rejected;
        }

        var accepted = await verifier.VerifyAsync(
            challengeId, challenge.UserId, purpose, code, key.Value, now, cancellationToken);
        if (accepted)
        {
            await security.RegisterSuccessAsync(user.Id, AuthFactor.Otp, now, cancellationToken);
            return new OtpVerificationResult(OtpStatus.Accepted, user.Id, purpose);
        }

        var failure = await security.RegisterFailureAsync(
            user.Id, AuthFactor.Otp, now, cancellationToken);
        return failure.IsLocked
            ? new OtpVerificationResult(
                OtpStatus.LockedOut, default, purpose, failure.LockedUntil,
                failure.RetryAfterSeconds(now))
            : OtpVerificationResult.Rejected;
    }
}

using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class OtpVerificationService(
    UserManager<StaffUser> users,
    EnterpriseDbContext db,
    EmailChallengeVerifier verifier,
    EmailChallengeKey key)
{
    public async Task<OtpVerificationResult> VerifyAsync(Guid challengeId, string code, CancellationToken cancellationToken)
    {
        var challenge = await db.EmailChallenges.FindAsync([challengeId], cancellationToken);
        if (challenge is null || challenge.Consumed || challenge.Purpose != "sign-in" || challenge.Attempts >= 5)
        {
            return OtpVerificationResult.Rejected;
        }

        var user = await users.FindByIdAsync(challenge.UserId.ToString());
        if (user is null || user.IsDisabled || !user.EmailConfirmed || await users.IsLockedOutAsync(user))
        {
            return OtpVerificationResult.Rejected;
        }

        var now = DateTimeOffset.UtcNow;
        if (now >= challenge.ExpiresAt)
        {
            return OtpVerificationResult.Rejected;
        }
        var accepted = await verifier.VerifyAsync(challengeId, challenge.UserId, challenge.Purpose, code, key.Value, now, cancellationToken);

        if (accepted)
        {
            await users.ResetAccessFailedCountAsync(user);
            return new OtpVerificationResult(true, user.Id, challenge.Purpose);
        }

        await users.AccessFailedAsync(user);
        return OtpVerificationResult.Rejected;
    }
}

public sealed record OtpVerificationResult(bool Accepted, Guid UserId = default, string Purpose = "")
{
    public static OtpVerificationResult Rejected { get; } = new(false);
}

using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class EmailChallengeVerifier(EnterpriseDbContext db)
{
    public async Task<bool> VerifyAsync(
        Guid challengeId, Guid userId, string purpose, string? code, byte[] key,
        DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var challenge = await db.EmailChallenges.SingleOrDefaultAsync(
            item => item.Id == challengeId && item.UserId == userId && item.Purpose == purpose,
            cancellationToken);
        if (challenge is null)
            return false;

        var accepted = challenge.TryConsume(code, key, now);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return accepted;
        }
        catch (DbUpdateConcurrencyException)
        {
            db.Entry(challenge).State = EntityState.Detached;
            return false;
        }
    }
}

using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Periodic cleanup of expired and consumed records per the data retention policy.
/// Retention periods: EmailChallenges (1 day), PasswordResetGrants (1 day),
/// StaffSessions (1 day), DistributedRateLimitEntries (1 hour).
/// Financial transactions and audit events are retained per regulatory requirements (7 years).
/// </summary>
public sealed class DataRetentionService(
    EnterpriseDbContext db,
    TimeProvider clock,
    ILogger<DataRetentionService> logger)
{
    public async Task CleanupAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var cutoff1Day = now.AddDays(-1);
        var cutoff1Hour = now.AddHours(-1);

        // Clean up expired/consumed email challenges
        var challenges = await db.EmailChallenges
            .Where(c => c.ExpiresAt < cutoff1Day || c.Consumed)
            .ToListAsync(cancellationToken);
        db.EmailChallenges.RemoveRange(challenges);

        // Clean up expired password reset grants
        var grants = await db.PasswordResetGrants
            .Where(g => g.ExpiresAt < cutoff1Day)
            .ToListAsync(cancellationToken);
        db.PasswordResetGrants.RemoveRange(grants);

        // Clean up revoked/expired staff sessions
        var sessions = await db.StaffSessions
            .Where(s => s.Revoked || s.ExpiresAt < cutoff1Day)
            .ToListAsync(cancellationToken);
        db.StaffSessions.RemoveRange(sessions);

        // Clean up old rate limit entries
        var rateLimits = await db.DistributedRateLimitEntries
            .Where(r => r.WindowStart < cutoff1Hour)
            .ToListAsync(cancellationToken);
        db.DistributedRateLimitEntries.RemoveRange(rateLimits);

        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Data retention cleanup: removed {Challenges} challenges, {Grants} grants, {Sessions} sessions, {RateLimits} rate limits.",
            challenges.Count, grants.Count, sessions.Count, rateLimits.Count);
    }
}
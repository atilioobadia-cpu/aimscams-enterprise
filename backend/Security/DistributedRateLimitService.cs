using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// PostgreSQL-backed shared rate limiter. Counters are stored in
/// <see cref="DistributedRateLimitEntry"/> so that limits are enforced across
/// API instances instead of per process.
/// </summary>
public sealed class DistributedRateLimitService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<(bool Allowed, int RetryAfterSeconds)> TryAcquireAsync(
        string policy, string partitionKey, int permitLimit, TimeSpan window,
        CancellationToken cancellationToken)
    {
        if (permitLimit <= 0) return (false, (int)window.TotalSeconds);

        var now = clock.GetUtcNow();
        var windowStart = new DateTimeOffset(
            now.Year, now.Month, now.Day, now.Hour, now.Minute, 0, now.Offset);
        // Coarse fixed window: align to window boundaries.
        var epoch = new DateTimeOffset(1970, 1, 1, 0, 0, 0, TimeSpan.Zero);
        var windowIndex = (long)((now - epoch).TotalSeconds / window.TotalSeconds);
        windowStart = epoch.AddSeconds(windowIndex * window.TotalSeconds);

        var entry = await db.DistributedRateLimitEntries
            .SingleOrDefaultAsync(e => e.Policy == policy && e.PartitionKey == partitionKey
                && e.WindowStart == windowStart, cancellationToken);

        if (entry is null)
        {
            db.DistributedRateLimitEntries.Add(new DistributedRateLimitEntry
            {
                Id = Guid.NewGuid(),
                Policy = policy,
                PartitionKey = partitionKey,
                WindowStart = windowStart,
                Count = 1,
                UpdatedAt = now
            });
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return (true, 0);
            }
            catch (DbUpdateException)
            {
                // Another instance inserted the row first; re-read below.
            }
            entry = await db.DistributedRateLimitEntries
                .SingleOrDefaultAsync(e => e.Policy == policy && e.PartitionKey == partitionKey
                    && e.WindowStart == windowStart, cancellationToken);
            if (entry is null) return (true, 0);
        }

        if (entry.Count >= permitLimit)
        {
            var retryAfter = (int)(windowStart + window - now).TotalSeconds;
            if (retryAfter < 1) retryAfter = 1;
            return (false, retryAfter);
        }

        entry.Count++;
        entry.UpdatedAt = now;
        await db.SaveChangesAsync(cancellationToken);
        return (true, 0);
    }
}

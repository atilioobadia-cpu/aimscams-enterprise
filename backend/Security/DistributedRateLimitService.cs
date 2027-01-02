using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// PostgreSQL-backed shared rate limiter. Counters are stored in
/// <see cref="DistributedRateLimitEntry"/> so that limits are enforced across
/// API instances instead of per process.
/// </summary>
public sealed class DistributedRateLimitService(EnterpriseDbContext db, TimeProvider clock)
{
    private const int MaxPolicyLength = 64;
    private const int MaxPartitionKeyLength = 256;

    public async Task<(bool Allowed, int RetryAfterSeconds)> TryAcquireAsync(
        string policy, string partitionKey, int permitLimit, TimeSpan window,
        CancellationToken cancellationToken)
    {
        if (permitLimit <= 0) return (false, Math.Max(1, (int)window.TotalSeconds));

        var normalizedPolicy = policy.Length > MaxPolicyLength ? policy[..MaxPolicyLength] : policy;
        var normalizedPartition = partitionKey.Length > MaxPartitionKeyLength
            ? partitionKey[..MaxPartitionKeyLength]
            : partitionKey;

        var now = clock.GetUtcNow().ToUniversalTime();
        var epoch = new DateTimeOffset(1970, 1, 1, 0, 0, 0, TimeSpan.Zero);
        var windowIndex = (long)((now - epoch).TotalSeconds / window.TotalSeconds);
        var windowStart = epoch.AddSeconds(windowIndex * window.TotalSeconds);

        if (db.Database.IsNpgsql())
        {
            var newCount = await UpsertPostgreSqlCountAsync(
                normalizedPolicy, normalizedPartition, windowStart, now, permitLimit, cancellationToken);
            if (newCount > permitLimit)
            {
                return (false, ComputeRetryAfterSeconds(windowStart, window, now));
            }
            return (true, 0);
        }

        // EF InMemory / non-PostgreSQL fallback path (used by unit tests).
        for (var attempt = 0; attempt < 3; attempt++)
        {
            var entry = await db.DistributedRateLimitEntries
                .SingleOrDefaultAsync(e => e.Policy == normalizedPolicy
                    && e.PartitionKey == normalizedPartition
                    && e.WindowStart == windowStart, cancellationToken);

            if (entry is null)
            {
                var created = new DistributedRateLimitEntry
                {
                    Id = Guid.NewGuid(),
                    Policy = normalizedPolicy,
                    PartitionKey = normalizedPartition,
                    WindowStart = windowStart,
                    Count = 1,
                    UpdatedAt = now
                };
                db.DistributedRateLimitEntries.Add(created);
                try
                {
                    await db.SaveChangesAsync(cancellationToken);
                    return (true, 0);
                }
                catch (DbUpdateException)
                {
                    db.Entry(created).State = EntityState.Detached;
                    continue;
                }
            }

            if (entry.Count >= permitLimit)
            {
                return (false, ComputeRetryAfterSeconds(windowStart, window, now));
            }

            entry.Count = entry.Count < permitLimit ? entry.Count + 1 : entry.Count;
            entry.UpdatedAt = now;
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return (true, 0);
            }
            catch (DbUpdateException)
            {
                db.Entry(entry).State = EntityState.Detached;
            }
        }

        return (false, ComputeRetryAfterSeconds(windowStart, window, now));
    }

    private async Task<int> UpsertPostgreSqlCountAsync(
        string policy, string partitionKey, DateTimeOffset windowStart, DateTimeOffset now,
        int permitLimit, CancellationToken cancellationToken)
    {
        var cap = permitLimit < int.MaxValue ? permitLimit + 1 : int.MaxValue;
        var connection = db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = """
                INSERT INTO "DistributedRateLimitEntries" ("Id", "Policy", "PartitionKey", "WindowStart", "Count", "UpdatedAt")
                VALUES (@id, @policy, @partitionKey, @windowStart, 1, @updatedAt)
                ON CONFLICT ("Policy", "PartitionKey", "WindowStart")
                DO UPDATE SET
                    "Count" = LEAST("DistributedRateLimitEntries"."Count" + 1, @cap),
                    "UpdatedAt" = EXCLUDED."UpdatedAt"
                RETURNING "Count";
                """;
            if (db.Database.CurrentTransaction is { } currentTx)
            {
                command.Transaction = currentTx.GetDbTransaction();
            }

            AddParam(command, "@id", Guid.NewGuid());
            AddParam(command, "@policy", policy);
            AddParam(command, "@partitionKey", partitionKey);
            AddParam(command, "@windowStart", windowStart);
            AddParam(command, "@updatedAt", now);
            AddParam(command, "@cap", cap);

            var result = await command.ExecuteScalarAsync(cancellationToken);
            return Convert.ToInt32(result);
        }
        finally
        {
            if (shouldClose && connection.State == ConnectionState.Open)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static void AddParam(System.Data.Common.DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }

    private static int ComputeRetryAfterSeconds(DateTimeOffset windowStart, TimeSpan window, DateTimeOffset now)
    {
        var retryAfter = (int)(windowStart + window - now).TotalSeconds;
        return retryAfter < 1 ? 1 : retryAfter;
    }
}

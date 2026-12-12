namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// Shared rate-limit counter row. One row per (policy, partition key, window start).
/// Used by <see cref="DistributedRateLimitService"/> so that limits are enforced
/// across API instances instead of per process.
/// </summary>
public sealed class DistributedRateLimitEntry
{
    public Guid Id { get; set; }
    public string Policy { get; set; } = "";
    public string PartitionKey { get; set; } = "";
    public DateTimeOffset WindowStart { get; set; }
    public int Count { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

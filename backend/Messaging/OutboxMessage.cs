namespace Aimscams.Enterprise.Api.Messaging;

/// <summary>
/// Durable transactional outbox record for asynchronous SMS, email, webhook,
/// and mobile-money notifications with idempotency and dead-letter tracking.
/// </summary>
public sealed class OutboxMessage
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Channel { get; set; } = "WEBHOOK"; // EMAIL | SMS | WEBHOOK | INTERNAL
    public string EventType { get; set; } = "";
    public string Recipient { get; set; } = "";
    public string PayloadJson { get; set; } = "{}";
    public string IdempotencyKey { get; set; } = "";
    public string Status { get; set; } = OutboxMessageStatus.Pending;
    public int AttemptCount { get; set; }
    public int MaxAttempts { get; set; } = 5;
    public DateTimeOffset NextAttemptAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ProcessedAt { get; set; }
    public string? LastError { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public static class OutboxMessageStatus
{
    public const string Pending = "PENDING";
    public const string Processing = "PROCESSING";
    public const string Processed = "PROCESSED";
    public const string DeadLetter = "DEAD_LETTER";
}

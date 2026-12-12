namespace Aimscams.Enterprise.Api.Auditing;

public sealed class AuditEvent
{
    private AuditEvent() { }

    public Guid Id { get; private set; }
    public Guid InstitutionId { get; private set; }
    public Guid TargetUserId { get; private set; }
    public string DatabaseOperator { get; private set; } = "";
    public string Action { get; private set; } = "";
    public string Outcome { get; private set; } = "";
    public DateTimeOffset OccurredAt { get; private set; }
    public string? EntityType { get; private set; }
    public string? EntityId { get; private set; }
    public string? CorrelationId { get; private set; }

    public static AuditEvent Record(
        Guid institutionId, Guid actorUserId, string action, string outcome,
        string databaseOperator, DateTimeOffset occurredAt,
        string? entityType = null, string? entityId = null, string? correlationId = null)
    {
        if (institutionId == Guid.Empty || actorUserId == Guid.Empty ||
            string.IsNullOrWhiteSpace(action) || action.Length > 64 ||
            string.IsNullOrWhiteSpace(outcome) || outcome.Length > 32 ||
            string.IsNullOrWhiteSpace(databaseOperator) || databaseOperator.Length > 128)
            throw new ArgumentException("Audit event fields are invalid.");

        return new AuditEvent
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            TargetUserId = actorUserId,
            DatabaseOperator = databaseOperator,
            Action = action,
            Outcome = outcome,
            OccurredAt = occurredAt.ToUniversalTime(),
            EntityType = Trim(entityType, 64),
            EntityId = Trim(entityId, 64),
            CorrelationId = Trim(correlationId, 128)
        };
    }

    private static string? Trim(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }

    public static AuditEvent FirstAdministratorProvisioned(
        Guid institutionId, Guid targetUserId, string databaseOperator, DateTimeOffset occurredAt)
    {
        if (institutionId == Guid.Empty || targetUserId == Guid.Empty ||
            string.IsNullOrWhiteSpace(databaseOperator) || databaseOperator.Length > 128)
            throw new ArgumentException("Institution, target and database operator are required.");

        return new AuditEvent
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            TargetUserId = targetUserId,
            DatabaseOperator = databaseOperator,
            Action = "first-administrator-provisioned",
            Outcome = "success",
            OccurredAt = occurredAt.ToUniversalTime()
        };
    }
}

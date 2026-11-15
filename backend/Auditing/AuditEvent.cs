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

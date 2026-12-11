namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// A snapshot of a loan repayment schedule at a point in time, created when
/// the schedule is revised (e.g., on restructuring). Aligned with Fineract's
/// schedule revision tracking.
/// </summary>
public sealed class LoanScheduleRevision
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public int RevisionNumber { get; set; }
    public string Reason { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public Guid CreatedByUserId { get; set; }
    public string ScheduleJson { get; set; } = "[]";
}

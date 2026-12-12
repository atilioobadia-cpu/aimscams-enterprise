namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Tracks loan officer assignment changes for a loan account. Aligned with
/// Fineract's LoanOfficerAssignmentHistory.
/// </summary>
public sealed class LoanOfficerAssignmentHistory
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public Guid? LoanOfficerId { get; set; }
    public string LoanOfficerName { get; set; } = "";
    public DateTimeOffset StartDate { get; set; }
    public DateTimeOffset? EndDate { get; set; }
    public Guid? AssignedByUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

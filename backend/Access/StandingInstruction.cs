namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// A standing instruction linked to a loan account, aligned with Fineract's
/// createStandingInstructionAtDisbursement feature.
/// </summary>
public sealed class StandingInstruction
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public string Rule { get; set; } = "";
    public string ProductChargeName { get; set; } = "";
    public string SourceProduct { get; set; } = "";
    public string SourceAccount { get; set; } = "";
    public string Status { get; set; } = "Active";
    public DateTimeOffset? LastExecutedAt { get; set; }
    public int ExecutionCount { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}


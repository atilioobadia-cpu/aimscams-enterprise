namespace Aimscams.Enterprise.Api.Access;

public sealed class StandingInstruction
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public Guid BranchId { get; set; }
    public Guid CreatedByUserId { get; set; }
    public long AmountMinorUnits { get; set; }
    public string Frequency { get; set; } = "Monthly";
    public int Interval { get; set; } = 1;
    public DateOnly NextExecutionDate { get; set; }
    public Guid SourceSavingsAccountId { get; set; }
    public string ConsentReference { get; set; } = "";
    public Guid PrincipalLedgerId { get; set; }
    public Guid? ChargeIncomeLedgerId { get; set; }
    public string LastExecutionIdempotencyKey { get; set; } = "";
    public Guid? LastTransactionId { get; set; }
    public string Rule { get; set; } = "";
    public string ProductChargeName { get; set; } = "";
    public string SourceProduct { get; set; } = "";
    public string SourceAccount { get; set; } = "";
    public string Status { get; set; } = "Active";
    public DateTimeOffset? LastExecutedAt { get; set; }
    public int ExecutionCount { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

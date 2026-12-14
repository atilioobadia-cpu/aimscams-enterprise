namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// A disbursement tranche for a loan account. Aligned with Fineract's
/// LoanDisbursementDetails. Supports multi-tranche disbursement.
/// </summary>
public sealed class LoanDisbursementDetail
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public DateOnly ExpectedDisbursementDate { get; set; }
    public DateOnly? ActualDisbursementDate { get; set; }
    public long PrincipalMinorUnits { get; set; }
    public long ManagementFeeMinorUnits { get; set; }
    public Guid? FinancialTransactionId { get; set; }
    public string Status { get; set; } = "Pending"; // Pending/Disbursed/Reversed
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

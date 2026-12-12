namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Stores interest recalculation settings and state for a loan account.
/// Aligned with Fineract's LoanInterestRecalculationDetails.
/// </summary>
public sealed class LoanInterestRecalculationDetails
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public bool IsEnabled { get; set; }
    public string RecalculationFrequency { get; set; } = "OnRepayment";
    public DateTimeOffset? LastRecalculatedAt { get; set; }
    public long RecalculatedInterestMinorUnits { get; set; }
    public string? Notes { get; set; }
}

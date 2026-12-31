namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanGuarantor
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public Guid GuarantorClientId { get; set; }
    public Guid? SavingsAccountId { get; set; }
    public long GuaranteedAmountMinorUnits { get; set; }
    public long EnforcedAmountMinorUnits { get; set; }
    public string Status { get; set; } = "ACTIVE"; // ACTIVE | RELEASED | ENFORCED
    public string ConsentStatus { get; set; } = "CONFIRMED"; // PENDING | CONFIRMED
    public DateTimeOffset? ConsentAt { get; set; }
    public DateTimeOffset? ReleasedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

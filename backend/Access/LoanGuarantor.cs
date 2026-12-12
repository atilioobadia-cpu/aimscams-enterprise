namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanGuarantor
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public Guid GuarantorClientId { get; set; }
    public long GuaranteedAmountMinorUnits { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

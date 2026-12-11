namespace Aimscams.Enterprise.Api.Access;

public sealed class Loan
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid ClientId { get; set; }
    public string Product { get; set; } = "STANDARD";
    public string Status { get; set; } = "ACTIVE";
    public long PrincipalAmountMinor { get; set; }
    public int InterestRateBasisPoints { get; set; }
    public int TermMonths { get; set; }
    public DateTimeOffset? DisbursedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

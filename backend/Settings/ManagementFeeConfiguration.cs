namespace Aimscams.Enterprise.Api.Settings;

public sealed class ManagementFeeConfiguration
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanProductId { get; set; }
    public Guid ActorUserId { get; set; }
    public decimal? PreviousRatePercent { get; set; }
    public Guid? PreviousLedgerId { get; set; }
    public decimal? NewRatePercent { get; set; }
    public Guid? NewLedgerId { get; set; }
    public DateTimeOffset OccurredAt { get; set; }
}

public sealed record ManagementFeeConfigurationRequest(decimal? RatePercent, Guid? LedgerId, DateTimeOffset? ExpectedUpdatedAt);
public sealed record ManagementFeeConfigurationResult(DateTimeOffset UpdatedAt);
public sealed record ManagementFeeLedgerOption(Guid Id, string Code, string Name);

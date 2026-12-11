namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Institution-approved provisioning configuration. Rules are stored as setup
/// records; this model never seeds rates or creates chart-of-account ledgers.
/// </summary>
public sealed class LoanProvisioningRule
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Status { get; set; } = "ACTIVE";
    public string? Description { get; set; }
    /// <summary>Explicit institution-approved provision measurement basis; unsupported values fail closed.</summary>
    public string? MeasurementBasis { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public List<LoanProvisioningCriterion> Criteria { get; set; } = [];
}

public sealed class LoanProvisioningCriterion
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid RuleId { get; set; }
    public string Category { get; set; } = "";
    public int DaysFrom { get; set; }
    public int? DaysTo { get; set; }
    /// <summary>Basis points: 100 basis points equal one percentage point.</summary>
    public int RateBasisPoints { get; set; }
    public Guid LiabilityLedgerId { get; set; }
    public Guid ExpenseLedgerId { get; set; }
    public Guid IncomeLedgerId { get; set; }
}

public sealed record LoanProvisioningCriterionInput(
    string Category,
    int DaysFrom,
    int? DaysTo,
    int RateBasisPoints,
    Guid LiabilityLedgerId,
    Guid ExpenseLedgerId,
    Guid IncomeLedgerId);

public sealed record LoanProvisioningRuleInput(
    string Code,
    string Name,
    string Status,
    string? Description,
    string? MeasurementBasis,
    IReadOnlyList<LoanProvisioningCriterionInput> Criteria);

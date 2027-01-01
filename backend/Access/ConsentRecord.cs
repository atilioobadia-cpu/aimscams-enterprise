namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Records user consent for data processing activities, as required by
/// Tanzania PDPA 2022 and GDPR. Each consent is versioned and timestamped.
/// </summary>
public sealed class ConsentRecord
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid InstitutionId { get; set; }
    public string ConsentType { get; set; } = ""; // e.g. "data-processing", "marketing", "third-party-sharing"
    public bool Granted { get; set; }
    public string ConsentVersion { get; set; } = "1.0";
    public DateTimeOffset GrantedAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }
}
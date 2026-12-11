namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// A branch of the institution. Field names follow the live branch resource
/// captured on `/settings/branch`; schedule and special dates are stored as
/// child rows so the weekly pattern is inspectable rather than a JSON blob.
/// </summary>
public sealed class Branch
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string Code { get; set; } = "";
    public string? AddressLine { get; set; }
    public string Region { get; set; } = "";
    public string? District { get; set; }
    public string? Ward { get; set; }
    public int NumberOfEmployees { get; set; }
    public string? LedgerCode { get; set; }
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; } = true;
    public DateOnly? ClosedOn { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<BranchScheduleDay> WeeklySchedule { get; set; } = [];
    public List<BranchSpecialDate> SpecialDates { get; set; } = [];
}

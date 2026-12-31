namespace Aimscams.Enterprise.Api.Accounting;

public sealed class FinancialYear
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Label { get; set; } = "";
    public string? Prefix { get; set; }
    public DateOnly FyStart { get; set; }
    public DateOnly FyEnd { get; set; }
    public bool IsActive { get; set; }
    public bool AccountLocked { get; set; }
    public DateTimeOffset? LockedAt { get; set; }
    public Guid? LockedByUserId { get; set; }
    public bool IsClosed { get; set; }
    public DateTimeOffset? ClosedAt { get; set; }
    public Guid? ClosedByUserId { get; set; }
    public Guid? ClosingJournalEntryId { get; set; }
    public Guid? RetainedEarningsLedgerId { get; set; }
    public long? NetIncomeMinorUnits { get; set; }
    public string? TenantId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
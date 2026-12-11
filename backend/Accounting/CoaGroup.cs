namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CoaGroup
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? ParentGroupId { get; set; }
    public string Name { get; set; } = "";
    public string Code { get; set; } = "";
    public string GroupType { get; set; } = ""; // Asset, Liability, Equity, Income, Expense
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
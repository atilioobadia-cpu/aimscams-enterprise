namespace Aimscams.Enterprise.Api.Accounting;

public sealed class AccountingCategory
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? ParentId { get; set; }
    public string Name { get; set; } = "";
    public string? Code { get; set; }
    public int CountryId { get; set; }
    public string? TenantId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CoaLedger
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid GroupId { get; set; }
    public string Name { get; set; } = "";
    public string Code { get; set; } = "";
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
namespace Aimscams.Enterprise.Api.Accounting;

public sealed class TaxRate
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string Code { get; set; } = "";
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public List<TaxComponent> Components { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class TaxComponent
{
    public Guid Id { get; set; }
    public Guid TaxRateId { get; set; }
    public string Name { get; set; } = "";
    public string Code { get; set; } = "";
    public decimal Rate { get; set; }
    public string LedgerCode { get; set; } = "";
}
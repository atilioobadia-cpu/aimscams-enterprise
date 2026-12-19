namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CoaLedger
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid GroupId { get; set; }
    public string Name { get; set; } = "";
    public string Code { get; set; } = "";
    public string? Description { get; set; }
    public long? OpeningBalanceMinorUnits { get; set; }
    public string OpeningBalanceDc { get; set; } = "Debit";
    public DateOnly? OpeningDate { get; set; }
    public Guid? BankCashAccountId { get; set; }
    public bool Reconciliation { get; set; }
    public Guid? CategoryId { get; set; }
    public DateOnly? MaturityDate { get; set; }
    public string? Notes { get; set; }
    public bool IsActive { get; set; } = true;
    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public long DebitMinorUnits { get; set; }
    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public long CreditMinorUnits { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

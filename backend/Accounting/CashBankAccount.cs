namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CashBankAccount
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string AccountNumber { get; set; } = "";
    public string Name { get; set; } = "";
    public string Type { get; set; } = ""; // Cash or Bank
    public string Channel { get; set; } = ""; // Resolved transaction channel (e.g. Teller, Bank, Cash Office)
    public string AccountCode { get; set; } = ""; // General ledger code
    public bool IsDefault { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
using System.ComponentModel.DataAnnotations;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// A savings account. Field names follow the live Wakandi savings list and
/// create dialog captured on `/account/saving`.
/// </summary>
public sealed class SavingsAccount
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ClientId { get; set; }
    public Guid ProductId { get; set; }
    public string AccountNumber { get; set; } = "";
    public string? AccountName { get; set; }
    public string Type { get; set; } = "Savings";
    public string Status { get; set; } = "Active";
    [ConcurrencyCheck]
    public long BalanceMinorUnits { get; set; }
    public long BlockedAmountMinorUnits { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

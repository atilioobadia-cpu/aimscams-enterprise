using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// A member's share capital account. Tracks units held and transactions.
/// </summary>
public sealed class ShareAccount
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ClientId { get; set; }
    public string AccountNumber { get; set; } = "";
    public long Units { get; set; }
    public long TotalPaidMinorUnits { get; set; }
    public string Status { get; set; } = "ACTIVE";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class ShareTransaction
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ShareAccountId { get; set; }
    public string Type { get; set; } = ""; // PURCHASE, TRANSFER_IN, TRANSFER_OUT, DIVIDEND
    public long Units { get; set; }
    public long AmountMinorUnits { get; set; }
    public Guid? CounterpartyAccountId { get; set; }
    public string? Reference { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
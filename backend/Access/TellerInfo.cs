using System.Text.Json;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Teller-specific settings captured from the live user-management form. Stored
/// as configuration; enforcement is implemented separately per transaction type.
/// </summary>
public sealed class TellerInfo
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid BranchId { get; set; }
    public string TellerName { get; set; } = "";
    public Guid GeneralLedgerId { get; set; }
    public Guid? ReserveLedgerId { get; set; }
    public Guid OverageLedgerId { get; set; }
    public Guid ShortageLedgerId { get; set; }
    public bool PostPrincipalInterestPenaltySeparately { get; set; }
    public bool AllowInterBranchAccountsLookup { get; set; }
    public bool AllowInterBranchTransactions { get; set; }
    public string TransactionModesJson { get; set; } = "[]";
    public string OpeningHoursPosting { get; set; } = "";
    public string BackdatedRestriction { get; set; } = "";
    public int? BackdatedAllowedDays { get; set; }
    public string ClientTransactionPermissionsJson { get; set; } = "[]";
    public string GeneralLedgerTransactionPermissionsJson { get; set; } = "[]";

    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public string[] TransactionModes
    {
        get => JsonSerializer.Deserialize<string[]>(TransactionModesJson) ?? [];
        set => TransactionModesJson = JsonSerializer.Serialize(value);
    }

    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public string[] ClientTransactionPermissions

    {
        get => JsonSerializer.Deserialize<string[]>(ClientTransactionPermissionsJson) ?? [];
        set => ClientTransactionPermissionsJson = JsonSerializer.Serialize(value);
    }

    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public string[] GeneralLedgerTransactionPermissions

    {
        get => JsonSerializer.Deserialize<string[]>(GeneralLedgerTransactionPermissionsJson) ?? [];
        set => GeneralLedgerTransactionPermissionsJson = JsonSerializer.Serialize(value);
    }
}

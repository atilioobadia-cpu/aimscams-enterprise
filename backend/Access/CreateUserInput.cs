namespace Aimscams.Enterprise.Api.Access;

public sealed record TellerInfoInput(
    Guid BranchId,
    string TellerName,
    Guid GeneralLedgerId,
    Guid? ReserveLedgerId,
    Guid OverageLedgerId,
    Guid ShortageLedgerId,
    bool PostPrincipalInterestPenaltySeparately,
    bool AllowInterBranchAccountsLookup,
    bool AllowInterBranchTransactions,
    string[] TransactionModes,
    string OpeningHoursPosting,
    string BackdatedRestriction,
    int? BackdatedAllowedDays,
    string[] ClientTransactionPermissions,
    string[] GeneralLedgerTransactionPermissions);

public sealed record CreateUserInput(
    string? FirstName,
    string? MiddleName,
    string? Surname,
    string? Email,
    string? CountryCode,
    string? PhoneNumber,
    IReadOnlyList<string>? RoleNames,
    IReadOnlyList<Guid>? BranchIds,
    bool? HasWBAAccess,
    bool? IsTeller,
    bool? IsActive,
    TellerInfoInput? TellerInfo);

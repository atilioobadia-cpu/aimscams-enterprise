using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record UserDetailView(
    Guid Id,
    string Email,
    string? FullName,
    string? FirstName,
    string? MiddleName,
    string? Surname,
    string? CountryCode,
    string? PhoneNumber,
    bool IsActive,
    IReadOnlyList<string> RoleNames,
    IReadOnlyList<Guid> BranchIds,
    bool HasWBAAccess,
    bool IsTeller,
    TellerInfoView? TellerInfo,
    string? AvatarUrl = null);

public sealed record TellerInfoView(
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

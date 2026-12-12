namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Loan account lifecycle statuses, aligned with Apache Fineract's loan state
/// machine. Statuses are stored as strings in the database for backward
/// compatibility; this enum provides type-safe transitions.
/// </summary>
public enum LoanStatus
{
    SubmittedAndPendingApproval,
    Approved,
    Active,
    Overpaid,
    ClosedObligationsMet,
    ClosedWrittenOff,
    ClosedRescheduled,
    WithdrawnByClient,
    Rejected,
    WrittenOff,
}

public static class LoanStatusExtensions
{
    public static string ToStorage(this LoanStatus status) => status switch
    {
        LoanStatus.SubmittedAndPendingApproval => "SUBMITTED_AND_PENDING_APPROVAL",
        LoanStatus.Approved => "APPROVED",
        LoanStatus.Active => "ACTIVE",
        LoanStatus.Overpaid => "OVERPAID",
        LoanStatus.ClosedObligationsMet => "CLOSED_OBLIGATIONS_MET",
        LoanStatus.ClosedWrittenOff => "CLOSED_WRITTEN_OFF",
        LoanStatus.ClosedRescheduled => "CLOSED_RESCHEULED",
        LoanStatus.WithdrawnByClient => "WITHDRAWN_BY_CLIENT",
        LoanStatus.Rejected => "REJECTED",
        LoanStatus.WrittenOff => "WRITTEN_OFF",
        _ => "UNKNOWN",
    };

    public static LoanStatus? FromStorage(string? value) => value?.Trim().ToUpperInvariant() switch
    {
        "SUBMITTED_AND_PENDING_APPROVAL" or "NEW" or "PENDING" => LoanStatus.SubmittedAndPendingApproval,
        "APPROVED" => LoanStatus.Approved,
        "ACTIVE" or "DISBURSED" => LoanStatus.Active,
        "OVERPAID" => LoanStatus.Overpaid,
        "CLOSED" or "CLOSED_OBLIGATIONS_MET" => LoanStatus.ClosedObligationsMet,
        "CLOSED_WRITTEN_OFF" => LoanStatus.ClosedWrittenOff,
        "CLOSED_RESCHEULED" or "RESCHEULED" => LoanStatus.ClosedRescheduled,
        "WITHDRAWN_BY_CLIENT" or "WITHDRAWN" => LoanStatus.WithdrawnByClient,
        "REJECTED" => LoanStatus.Rejected,
        "WRITTEN_OFF" => LoanStatus.WrittenOff,
        "DELINQUENT" => LoanStatus.Active,
        _ => null,
    };

    public static bool IsClosed(this LoanStatus status) =>
        status is LoanStatus.ClosedObligationsMet or LoanStatus.ClosedWrittenOff
            or LoanStatus.ClosedRescheduled or LoanStatus.WithdrawnByClient or LoanStatus.Rejected;

    public static bool IsActive(this LoanStatus status) =>
        status is LoanStatus.Active or LoanStatus.Overpaid;
}

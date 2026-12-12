namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Validates loan account status transitions, aligned with Apache Fineract's
/// loan state machine. Transitions not in the allowed matrix are rejected.
/// </summary>
public static class LoanStatusTransitionValidator
{
    private static readonly Dictionary<LoanStatus, HashSet<LoanStatus>> Allowed = new()
    {
        [LoanStatus.SubmittedAndPendingApproval] = new()
        {
            LoanStatus.Approved,
            LoanStatus.Rejected,
            LoanStatus.WithdrawnByClient,
        },
        [LoanStatus.Approved] = new()
        {
            LoanStatus.Active, // disbursement
            LoanStatus.Rejected,
            LoanStatus.WithdrawnByClient,
        },
        [LoanStatus.Active] = new()
        {
            LoanStatus.Overpaid,
            LoanStatus.ClosedObligationsMet,
            LoanStatus.ClosedWrittenOff,
            LoanStatus.ClosedRescheduled,
            LoanStatus.WrittenOff,
        },
        [LoanStatus.Overpaid] = new()
        {
            LoanStatus.ClosedObligationsMet,
            LoanStatus.ClosedWrittenOff,
            LoanStatus.ClosedRescheduled,
            LoanStatus.WrittenOff,
        },
        [LoanStatus.ClosedObligationsMet] = new(),
        [LoanStatus.ClosedWrittenOff] = new(),
        [LoanStatus.ClosedRescheduled] = new(),
        [LoanStatus.WithdrawnByClient] = new(),
        [LoanStatus.Rejected] = new(),
        [LoanStatus.WrittenOff] = new(),
    };

    public static bool IsAllowed(LoanStatus from, LoanStatus to) =>
        Allowed.TryGetValue(from, out var targets) && targets.Contains(to);

    public static IReadOnlyCollection<LoanStatus> AllowedTargets(LoanStatus from) =>
        Allowed.TryGetValue(from, out var targets) ? targets : Array.Empty<LoanStatus>();

    public static string? Validate(string? fromStorage, string? toStorage)
    {
        var from = LoanStatusExtensions.FromStorage(fromStorage);
        var to = LoanStatusExtensions.FromStorage(toStorage);
        if (from is null) return $"Unknown source status '{fromStorage}'.";
        if (to is null) return $"Unknown target status '{toStorage}'.";
        if (from == to) return null; // no-op allowed
        if (!IsAllowed(from.Value, to.Value))
            return $"Transition from '{fromStorage}' to '{toStorage}' is not allowed.";
        return null;
    }
}

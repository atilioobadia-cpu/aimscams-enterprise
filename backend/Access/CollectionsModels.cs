namespace Aimscams.Enterprise.Api.Access;

public sealed class CollectionCase
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid LoanAccountId { get; set; }
    public Guid ClientId { get; set; }
    public string CaseNumber { get; set; } = "";
    public string Status { get; set; } = CollectionCaseStatuses.Open;
    public string Priority { get; set; } = CollectionCasePriorities.Medium;
    public string AgingBucket { get; set; } = "CURRENT";
    public int DaysPastDue { get; set; }
    public long OverdueAmountMinorUnits { get; set; }
    public Guid? AssignedOfficerId { get; set; }
    public string? AssignedOfficerName { get; set; }
    public DateOnly? NextFollowUpDate { get; set; }
    public string? Summary { get; set; }
    public DateTimeOffset OpenedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ResolvedAt { get; set; }
    public Guid CreatedByUserId { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public uint Version { get; set; }
}

public sealed class CollectionPromiseToPay
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid CollectionCaseId { get; set; }
    public Guid LoanAccountId { get; set; }
    public long PromisedAmountMinorUnits { get; set; }
    public DateOnly PromisedDate { get; set; }
    public string Status { get; set; } = PromiseToPayStatuses.Pending;
    public long ActualPaidMinorUnits { get; set; }
    public string? Notes { get; set; }
    public Guid CreatedByUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class CollectionActivityLog
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid CollectionCaseId { get; set; }
    public string Channel { get; set; } = CollectionChannels.Note;
    public string Outcome { get; set; } = CollectionOutcomes.Note;
    public string Notes { get; set; } = "";
    public DateOnly? NextActionDate { get; set; }
    public Guid? OutboxMessageId { get; set; }
    public Guid ActorUserId { get; set; }
    public string? ActorName { get; set; }
    public DateTimeOffset LoggedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class DunningRule
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public int MinDaysPastDue { get; set; } = 1;
    public int? MaxDaysPastDue { get; set; }
    public string Channel { get; set; } = DunningChannels.Sms;
    public int FrequencyDays { get; set; } = 3;
    public string MessageTemplate { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public bool AutoEscalate { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public static class CollectionCaseStatuses
{
    public const string Open = "OPEN";
    public const string InProgress = "IN_PROGRESS";
    public const string PromiseToPay = "PROMISE_TO_PAY";
    public const string Escalated = "ESCALATED";
    public const string Resolved = "RESOLVED";
    public const string Closed = "CLOSED";

    public static readonly IReadOnlySet<string> Active = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Open, InProgress, PromiseToPay, Escalated,
    };

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Open, InProgress, PromiseToPay, Escalated, Resolved, Closed,
    };
}

public static class CollectionCasePriorities
{
    public const string Low = "LOW";
    public const string Medium = "MEDIUM";
    public const string High = "HIGH";
    public const string Critical = "CRITICAL";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Low, Medium, High, Critical,
    };
}

public static class PromiseToPayStatuses
{
    public const string Pending = "PENDING";
    public const string Kept = "KEPT";
    public const string Partial = "PARTIAL";
    public const string Broken = "BROKEN";
    public const string Cancelled = "CANCELLED";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Pending, Kept, Partial, Broken, Cancelled,
    };
}

public static class CollectionChannels
{
    public const string Call = "CALL";
    public const string Sms = "SMS";
    public const string Email = "EMAIL";
    public const string FieldVisit = "FIELD_VISIT";
    public const string Letter = "LETTER";
    public const string Note = "NOTE";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Call, Sms, Email, FieldVisit, Letter, Note,
    };
}

public static class CollectionOutcomes
{
    public const string Reached = "REACHED";
    public const string NoAnswer = "NO_ANSWER";
    public const string PromiseMade = "PROMISE_MADE";
    public const string Dispute = "DISPUTE";
    public const string ReminderSent = "REMINDER_SENT";
    public const string Escalated = "ESCALATED";
    public const string Note = "NOTE";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Reached, NoAnswer, PromiseMade, Dispute, ReminderSent, Escalated, Note,
    };
}

public static class DunningChannels
{
    public const string Sms = "SMS";
    public const string Email = "EMAIL";
    public const string Both = "BOTH";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Sms, Email, Both,
    };
}

public sealed record CreateCollectionCaseRequest(
    Guid LoanAccountId,
    string? Priority,
    Guid? AssignedOfficerId,
    DateOnly? NextFollowUpDate,
    string? Summary);

public sealed record UpdateCollectionCaseRequest(
    string? Status,
    string? Priority,
    Guid? AssignedOfficerId,
    DateOnly? NextFollowUpDate,
    string? Summary);

public sealed record LogCollectionActivityRequest(
    string Channel,
    string Outcome,
    string Notes,
    DateOnly? NextActionDate);

public sealed record CreatePromiseToPayRequest(
    long PromisedAmountMinorUnits,
    DateOnly PromisedDate,
    string? Notes);

public sealed record UpdatePromiseToPayRequest(
    string Status,
    long? ActualPaidMinorUnits,
    string? Notes);

public sealed record UpsertDunningRuleRequest(
    string Name,
    int MinDaysPastDue,
    int? MaxDaysPastDue,
    string Channel,
    int FrequencyDays,
    string MessageTemplate,
    bool IsActive,
    bool AutoEscalate);

public sealed record RunDunningRequest(DateOnly? AsOfDate);

public sealed record SyncDelinquentCasesRequest(int MinDaysPastDue = 1);

public sealed record CollectionLoanOption(
    Guid LoanId,
    string AccountNumber,
    string MemberName,
    string Status,
    int DaysPastDue,
    long OverdueAmountMinorUnits,
    bool HasOpenCase);

public sealed record CollectionsAgingCount(string Bucket, int CaseCount, long OverdueAmountMinorUnits);

public sealed record CollectionsSummaryView(
    int OpenCases,
    int EscalatedOrCriticalCases,
    int PendingPromises,
    int BrokenPromises,
    long TotalOverdueMinorUnits,
    IReadOnlyList<CollectionsAgingCount> AgingBuckets,
    IReadOnlyList<CollectionLoanOption> EligibleLoans);

public sealed record CollectionCaseListItem(
    Guid Id,
    string CaseNumber,
    Guid LoanAccountId,
    string AccountNumber,
    Guid ClientId,
    string MemberName,
    string? MemberPhone,
    string? MemberEmail,
    string Status,
    string Priority,
    string AgingBucket,
    int DaysPastDue,
    long OverdueAmountMinorUnits,
    Guid? AssignedOfficerId,
    string? AssignedOfficerName,
    DateOnly? NextFollowUpDate,
    string? Summary,
    int PendingPromises,
    DateTimeOffset? LastActivityAt,
    DateTimeOffset OpenedAt,
    DateTimeOffset? ResolvedAt);

public sealed record CollectionCaseDetailView(
    CollectionCaseListItem Case,
    string LoanStatus,
    string LoanProductName,
    long LoanBalanceMinorUnits,
    IReadOnlyList<CollectionPromiseToPay> Promises,
    IReadOnlyList<CollectionActivityLog> Activities);

public sealed record PromiseToPayListItem(
    Guid Id,
    Guid CollectionCaseId,
    string CaseNumber,
    Guid LoanAccountId,
    string AccountNumber,
    string MemberName,
    long PromisedAmountMinorUnits,
    DateOnly PromisedDate,
    string Status,
    long ActualPaidMinorUnits,
    string? Notes,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record SyncDelinquentCasesResult(
    int CasesOpened,
    int CasesRefreshed,
    int PromisesMarkedBroken,
    DateOnly AsOfDate);

public sealed record RunDunningResult(
    int RulesEvaluated,
    int CasesMatched,
    int MessagesEnqueued,
    int SkippedAlreadySent,
    int CasesEscalated,
    DateOnly AsOfDate);

public sealed record CollectionsOpResult<T>(bool Success, T? Data, string? Error, int StatusCode = 200)
{
    public static CollectionsOpResult<T> Ok(T data, int statusCode = 200) => new(true, data, null, statusCode);
    public static CollectionsOpResult<T> Fail(string error, int statusCode = 400) => new(false, default, error, statusCode);
}

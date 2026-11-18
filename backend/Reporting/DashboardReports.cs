using System.Globalization;
using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record DashboardMetric(string State, string? Value, string? Format, string? Reason);

public sealed record DashboardSeries(string Label, IReadOnlyList<string> Values, string Format);

public sealed record DashboardChart(
    string State,
    IReadOnlyList<string> Labels,
    IReadOnlyList<DashboardSeries> Series,
    string? Reason);

public sealed record DashboardUnavailable(string Key, string Title, string Reason);

public sealed record DashboardReport(
    string GeneratedAtUtc,
    IReadOnlyDictionary<string, DashboardMetric> Metrics,
    IReadOnlyDictionary<string, DashboardChart> Charts,
    IReadOnlyList<DashboardUnavailable> Unavailable);

public sealed class DashboardReports(EnterpriseDbContext db, RoleGrantReader grants)
{
    private const string Permission = "dashboard.members.view";

    public async Task<DashboardReport?> ReadAsync(Guid userId, CancellationToken cancellationToken)
    {
        var access = await grants.GetGrantsAsync(userId, Permission, cancellationToken);
        var scope = DashboardAccessScope.From(access);
        if (scope is null)
        {
            return null;
        }

        var institutionId = scope.InstitutionId;
        var branchIds = scope.BranchIds;
        var allBranches = scope.AllBranches;
        var now = DateTimeOffset.UtcNow;

        var clients = await db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))))
            .ToListAsync(cancellationToken);
        var clientIds = clients.Select(client => client.Id).ToHashSet();

        var loans = await db.Loans.AsNoTracking()
            .Where(loan => loan.InstitutionId == institutionId &&
                (allBranches || (loan.BranchId.HasValue && branchIds.Contains(loan.BranchId.Value))))
            .ToListAsync(cancellationToken);
        var scopedLoans = loans.Where(loan => clientIds.Contains(loan.ClientId)).ToList();

        var loanAccounts = await db.LoanAccounts.AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .ToListAsync(cancellationToken);
        var scopedAccounts = loanAccounts.Where(account => clientIds.Contains(account.ClientId)).ToList();

        var applications = await db.LoanApplications.AsNoTracking()
            .Where(application => application.InstitutionId == institutionId)
            .ToListAsync(cancellationToken);
        var scopedApplications = applications
            .Where(application => clientIds.Contains(application.ClientId)).ToList();

        var disbursedLoans = scopedLoans.Where(loan => loan.DisbursedAt.HasValue).ToList();
        var disbursedMinor = disbursedLoans.Aggregate(
            0L, (total, loan) => checked(total + loan.PrincipalAmountMinor));
        var monthStart = new DateTimeOffset(now.Year, now.Month, 1, 0, 0, 0, TimeSpan.Zero);
        var activeClientIds = scopedLoans.Where(loan => loan.Status == "ACTIVE")
            .Select(loan => loan.ClientId).ToHashSet();
        var overdueClientIds = scopedAccounts.Where(account => account.OverdueDays > 0)
            .Select(account => account.ClientId).ToHashSet();

        var metrics = new Dictionary<string, DashboardMetric>(StringComparer.Ordinal)
        {
            ["totalMembers"] = ReadyCount(clients.LongCount()),
            ["activeMembers"] = ReadyCount(clients.LongCount(client => client.Status == "ACTIVE")),
            ["newMembersThisMonth"] = ReadyCount(clients.LongCount(client => client.JoinedAt >= monthStart)),
            ["membersWithActiveLoans"] = ReadyCount(activeClientIds.LongCount()),
            ["clientsWithOverdueLoanAccounts"] = ReadyCount(overdueClientIds.LongCount()),
            ["loansDisbursed"] = ReadyCount(disbursedLoans.LongCount()),
            ["amountDisbursedMinor"] = Ready(disbursedMinor, "minor-units"),
            ["loanApplicationsRecorded"] = ReadyCount(scopedApplications.LongCount()),
        };

        var monthlyBuckets = BuildBuckets(12, now, includeYear: true);
        var growthValues = monthlyBuckets
            .Select(bucket => Digits(clients.LongCount(client =>
                client.JoinedAt.UtcDateTime <= bucket.CutoffUtc)))
            .ToArray();

        var disbursementBuckets = BuildBuckets(6, now, includeYear: false);
        var disbursementValues = disbursementBuckets
            .Select(bucket => Digits(disbursedLoans
                .Where(loan => InBucket(loan.DisbursedAt!.Value.UtcDateTime, bucket))
                .Aggregate(0L, (total, loan) => checked(total + loan.PrincipalAmountMinor))))
            .ToArray();

        var charts = new Dictionary<string, DashboardChart>(StringComparer.Ordinal)
        {
            ["membersGrowth"] = ReadyChart(
                monthlyBuckets.Select(bucket => bucket.LongLabel).ToArray(),
                "Members", growthValues, "count"),
            ["loanDisbursementsByMonth"] = ReadyChart(
                disbursementBuckets.Select(bucket => bucket.Label).ToArray(),
                "Disbursed", disbursementValues, "minor-units"),
            ["loanDisbursementsByProduct"] = GroupedChart(
                disbursedLoans,
                loan => loan.Product,
                loan => loan.PrincipalAmountMinor,
                "Product", "minor-units",
                "No disbursed loans in scope."),
            ["loanApplicationStages"] = GroupedChart(
                scopedApplications,
                application => application.Stage,
                _ => 1L,
                "Applications", "count",
                "No loan applications in scope."),
            ["clientsByStatus"] = GroupedChart(
                clients,
                client => client.Status,
                _ => 1L,
                "Clients", "count",
                "No clients in scope."),
        };

        return new DashboardReport(
            now.UtcDateTime.ToString("o", CultureInfo.InvariantCulture),
            metrics,
            charts,
            UnavailableReports());
    }

    private static DashboardMetric ReadyCount(long value) => Ready(value, "count");

    private static DashboardMetric Ready(long value, string format) =>
        new("ready", Digits(value), format, null);

    private static DashboardChart ReadyChart(
        IReadOnlyList<string> labels, string seriesLabel, IReadOnlyList<string> values, string format) =>
        new("ready", labels, [new DashboardSeries(seriesLabel, values, format)], null);

    private static DashboardChart GroupedChart<TSource>(
        IEnumerable<TSource> items,
        Func<TSource, string> labelSelector,
        Func<TSource, long> valueSelector,
        string seriesLabel,
        string format,
        string emptyReason)
    {
        var grouped = items
            .Select(item => new
            {
                Label = string.IsNullOrWhiteSpace(labelSelector(item)) ? "Unspecified" : labelSelector(item),
                Value = valueSelector(item),
            })
            .GroupBy(entry => entry.Label, StringComparer.Ordinal)
            .OrderBy(group => group.Key, StringComparer.Ordinal)
            .ToArray();
        if (grouped.Length == 0)
        {
            return new DashboardChart("ready", [], [], emptyReason);
        }

        var values = grouped
            .Select(group => Digits(group.Aggregate(0L, (total, entry) => checked(total + entry.Value))))
            .ToArray();
        return ReadyChart(grouped.Select(group => group.Key).ToArray(), seriesLabel, values, format);
    }

    private static string Digits(long value) => value.ToString(CultureInfo.InvariantCulture);

    private static bool InBucket(DateTime value, MonthBucket bucket) =>
        value.Year == bucket.Year && value.Month == bucket.Month && value <= bucket.CutoffUtc;

    private static IReadOnlyList<MonthBucket> BuildBuckets(
        int count, DateTimeOffset now, bool includeYear)
    {
        var first = new DateTime(now.Year, now.Month, 1);
        return Enumerable.Range(0, count)
            .Select(index => first.AddMonths(index - (count - 1)))
            .Select(date =>
            {
                var shortLabel = date.ToString("MMM", CultureInfo.InvariantCulture);
                var longLabel = includeYear
                    ? date.ToString("MMM yyyy", CultureInfo.InvariantCulture)
                    : shortLabel;
                return new MonthBucket(
                    date.Year,
                    date.Month,
                    shortLabel,
                    longLabel,
                    Min(new DateTime(date.Year, date.Month, 1).AddMonths(1), now.UtcDateTime));
            })
            .ToArray();
    }

    private static DateTime Min(DateTime left, DateTime right) => left < right ? left : right;

    private static IReadOnlyList<DashboardUnavailable> UnavailableReports() =>
    [
        new("cashFlow", "Funds in vs funds out",
            "Collections are not recorded in the local schema. Only loan disbursements are shown."),
        new("financialSummary", "Total savings, shares and loans",
            "Savings balances and share capital are not recorded in the local schema."),
        new("parBuckets", "Risk snapshot: PAR buckets",
            "PAR cutoffs and basis are not approved, and arrears amounts are not recorded in the local schema."),
        new("clientsInArrears", "Clients in arrears",
            "The approved arrears classification is not available. Clients with overdue loan accounts are shown instead."),
        new("principalInArrears", "Principal in arrears",
            "Principal-at-risk amounts are not recorded in the local schema."),
        new("outstandingLoanPrincipal", "Outstanding loan principal",
            "Outstanding principal, as distinct from account balance, is not recorded in the local schema."),
        new("growthRate", "Growth rate",
            "The reporting period and growth formula are not approved."),
        new("churnRate", "Churn rate",
            "Client status history is not recorded in the local schema."),
        new("activeYouthMembers", "Active youth members",
            "Age is not stored in a queryable field."),
        new("inactiveOver90Days", "Inactive over 90 days",
            "Client status history is not recorded in the local schema."),
        new("averageSavings", "Average savings",
            "Savings balances are not recorded in the local schema."),
        new("newVsRecurring", "New and recurring members",
            "The recurring-member definition is not approved."),
        new("registeredUsersOverTime", "Registered users over time",
            "User registration history is not part of the member report contract."),
        new("churnedUsersOverTime", "Churned users over time",
            "Client status history is not recorded in the local schema."),
        new("membersByGender", "Members by gender",
            "Gender is not stored in a queryable field."),
        new("membersByAgeGap", "Members by age gap",
            "Age is not stored in a queryable field."),
        new("disabilityStatus", "Disability status",
            "Disability status is not stored in a queryable field."),
        new("impairmentType", "Impairment type",
            "Impairment type is not stored in a queryable field."),
        new("churnedMembersByGender", "Churned members by gender",
            "Client status history is not recorded in the local schema."),
        new("loanTotalDefaults", "Total defaults",
            "The default classification is not approved."),
        new("loanTransactionsAmount", "Loan transactions amount",
            "Loan transactions are not recorded in the local schema."),
        new("loanProductInsights", "Loan product insights",
            "Product insight definitions are not approved."),
        new("loanParSummary", "Loan portfolio at risk summary",
            "PAR cutoffs and basis are not approved, and arrears amounts are not recorded in the local schema."),
        new("loanLossRatios", "Loan loss ratios",
            "Provisioning and charge-off rules are not approved."),
        new("loanGuarantorExposure", "Loan guarantor exposure",
            "Guarantor exposure aggregation is not approved."),
    ];

    private sealed record MonthBucket(
        int Year,
        int Month,
        string Label,
        string LongLabel,
        DateTime CutoffUtc);
}

internal sealed record DashboardAccessScope(
    Guid InstitutionId, bool AllBranches, IReadOnlyList<Guid> BranchIds)
{
    internal static DashboardAccessScope? From(IReadOnlyList<AccessGrant> access)
    {
        if (access.Count == 0)
        {
            return null;
        }

        return new DashboardAccessScope(
            access[0].InstitutionId,
            access.Any(grant => grant.InstitutionWide),
            access.Where(grant => grant.BranchId.HasValue)
                .Select(grant => grant.BranchId!.Value)
                .Distinct()
                .ToArray());
    }
}

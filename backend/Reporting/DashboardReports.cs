using System.Globalization;
using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record DashboardMetric(string State, string? Value, string? Format, string? Reason);

public sealed record DashboardSeries(string Label, IReadOnlyList<string> Values, string Format, string? Color = null);

public sealed record DashboardChart(
    string Kind,
    string State,
    IReadOnlyList<string> Labels,
    IReadOnlyList<DashboardSeries> Series,
    string? EmptyMessage,
    string? Reason = null);

public sealed record DashboardReport(
    string GeneratedAtUtc,
    IReadOnlyDictionary<string, DashboardMetric> Metrics,
    IReadOnlyDictionary<string, DashboardChart> Charts);

public sealed class DashboardReports(EnterpriseDbContext db, RoleGrantReader grants)
{
    private const string Permission = "dashboard.members.view";
    private const string EmptyMessage = "No data available yet";
    private const string Teal = "#0F766E";
    private const string Terracotta = "#C45B45";
    private const string Slate = "#334155";

    private sealed record ClientRow(DateTimeOffset JoinedAt, string Status);
    private sealed record LoanRow(DateTimeOffset? DisbursedAt, long PrincipalAmountMinor, string Status, Guid? ClientId);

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
        var monthStart = new DateTimeOffset(now.Year, now.Month, 1, 0, 0, 0, TimeSpan.Zero);

        var clients = await db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))))
            .Select(client => new ClientRow(client.JoinedAt, client.Status))
            .ToListAsync(cancellationToken);

        var scopedClientIds = await db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))))
            .Select(client => client.Id)
            .ToListAsync(cancellationToken);
        var clientIdSet = scopedClientIds.ToHashSet();

        var loans = await db.Loans.AsNoTracking()
            .Where(loan => loan.InstitutionId == institutionId &&
                (allBranches || (loan.BranchId.HasValue && branchIds.Contains(loan.BranchId.Value))))
            .Select(loan => new LoanRow(loan.DisbursedAt, loan.PrincipalAmountMinor, loan.Status, loan.ClientId))
            .ToListAsync(cancellationToken);
        var scopedLoans = loans.Where(loan => loan.ClientId.HasValue && clientIdSet.Contains(loan.ClientId.Value)).ToList();
        var disbursedLoans = scopedLoans.Where(loan => loan.DisbursedAt.HasValue).ToList();

        var overdueLoanClients = await db.LoanAccounts.AsNoTracking()
            .Where(account => account.InstitutionId == institutionId && account.OverdueDays > 0 && clientIdSet.Contains(account.ClientId))
            .Select(account => account.ClientId)
            .Distinct()
            .LongCountAsync(cancellationToken);

        var activeLoanMembers = scopedLoans
            .Where(loan => loan.Status == "ACTIVE" && loan.ClientId.HasValue)
            .Select(loan => loan.ClientId!.Value)
            .Distinct()
            .LongCount();

        var loanApplicationsRecorded = await db.LoanApplications.AsNoTracking()
            .Where(application => application.InstitutionId == institutionId &&
                clientIdSet.Contains(application.ClientId))
            .LongCountAsync(cancellationToken);

        var metrics = new Dictionary<string, DashboardMetric>(StringComparer.Ordinal)
        {
            ["totalMembers"] = ReadyCount(clients.Count),
            ["activeMembers"] = ReadyCount(clients.Count(client => IsActiveClient(client.Status))),
            ["newMembersThisMonth"] = ReadyCount(clients.Count(client => client.JoinedAt >= monthStart)),
            ["membersWithActiveLoans"] = ReadyCount(activeLoanMembers),
            ["clientsWithOverdueLoanAccounts"] = ReadyCount(overdueLoanClients),
            ["loansDisbursed"] = ReadyCount(disbursedLoans.Count),
            ["amountDisbursedMinor"] = Ready(disbursedLoans.Aggregate(0L, (total, loan) => checked(total + loan.PrincipalAmountMinor)), "minor-units"),
            ["loanApplicationsRecorded"] = ReadyCount(loanApplicationsRecorded),
        };

        var charts = new Dictionary<string, DashboardChart>(StringComparer.Ordinal)
        {
            ["fundsInVsFundsOut"] = UnavailableChart("bar", "Collections are not recorded in the local schema."),
            ["totalSavingsSharesLoans"] = UnavailableChart("bar", "Savings balances and share capital are not recorded in the local schema."),
            ["riskSnapshotParBuckets"] = UnavailableChart("bar", "PAR cutoffs and basis are not approved, and arrears amounts are not recorded in the local schema."),
            ["memberGrowth"] = MemberGrowthChart(clients, now),
            ["memberActivity"] = MemberActivityChart(clients),
            ["loanParticipation"] = LoanParticipationChart(clients.Count, activeLoanMembers),
            ["loanDisbursementTrends"] = LoanDisbursementTrendsChart(disbursedLoans, now),
            ["defaultsByLoanProduct"] = UnavailableChart("bar", "The default classification is not approved."),
            ["portfolioAtRisk"] = UnavailableChart("bar", "PAR cutoffs and basis are not approved, and arrears amounts are not recorded in the local schema."),
        };

        return new DashboardReport(now.UtcDateTime.ToString("o", CultureInfo.InvariantCulture), metrics, charts);
    }

    private static DashboardChart MemberGrowthChart(IReadOnlyList<ClientRow> clients, DateTimeOffset now)
    {
        var buckets = BuildBuckets(12, now, includeYear: true);
        var labels = buckets.Select(b => b.Label).ToArray();
        var totalMembers = buckets.Select(b => Digits(clients.LongCount(c => c.JoinedAt.UtcDateTime <= b.CutoffUtc))).ToArray();
        var newMembers = buckets.Select(b => Digits(clients.LongCount(c => c.JoinedAt.UtcDateTime.Year == b.Year && c.JoinedAt.UtcDateTime.Month == b.Month && c.JoinedAt.UtcDateTime <= b.CutoffUtc))).ToArray();
        return ReadyChart("line", labels,
        [
            new DashboardSeries("Total Members", totalMembers, "count", Teal),
            new DashboardSeries("New Members", newMembers, "count", Terracotta),
        ]);
    }

    private static DashboardChart MemberActivityChart(IReadOnlyList<ClientRow> clients)
    {
        if (clients.Count == 0) return EmptyChart("donut");
        var active = clients.LongCount(c => IsActiveClient(c.Status));
        var inactive = clients.Count - active;
        return ReadyChart("donut", ["Active", "Inactive"],
        [
            new DashboardSeries("Members", [Digits(active), Digits(inactive)], "count", null),
        ], [Teal, Terracotta]);
    }

    private static DashboardChart LoanParticipationChart(int totalMembers, long activeLoanMembers)
    {
        if (totalMembers <= 0) return EmptyChart("donut");
        var withLoans = Math.Min(activeLoanMembers, totalMembers);
        var withoutLoans = Math.Max(0, totalMembers - withLoans);
        return ReadyChart("donut", ["With active loans", "Without active loans"],
        [
            new DashboardSeries("Members", [Digits(withLoans), Digits(withoutLoans)], "count", null),
        ], [Teal, Slate]);
    }

    private static DashboardChart LoanDisbursementTrendsChart(IReadOnlyList<LoanRow> disbursedLoans, DateTimeOffset now)
    {
        var buckets = BuildBuckets(6, now, includeYear: false);
        var labels = buckets.Select(b => b.Label).ToArray();
        var amounts = buckets.Select(b => Digits(disbursedLoans.Where(l => InBucket(l.DisbursedAt!.Value.UtcDateTime, b)).Aggregate(0L, (total, loan) => checked(total + loan.PrincipalAmountMinor)))).ToArray();
        var counts = buckets.Select(b => Digits(disbursedLoans.LongCount(l => InBucket(l.DisbursedAt!.Value.UtcDateTime, b)))).ToArray();
        return ReadyChart("bar", labels,
        [
            new DashboardSeries("Disbursed amount", amounts, "minor-units", Teal),
            new DashboardSeries("Disbursement count", counts, "count", Terracotta),
        ]);
    }

    private static bool IsActiveClient(string? status) =>
        string.Equals(status, "ACTIVE", StringComparison.OrdinalIgnoreCase);

    private static DashboardMetric ReadyCount(long value) => Ready(value, "count");
    private static DashboardMetric Ready(long value, string format) => new("ready", Digits(value), format, null);

    private static DashboardChart ReadyChart(string kind, IReadOnlyList<string> labels, IReadOnlyList<DashboardSeries> series, IReadOnlyList<string>? donutColors = null)
    {
        if (kind == "donut" && donutColors != null && series.Count > 0)
        {
            series = [series[0] with { Color = string.Join(",", donutColors) }];
        }
        return new DashboardChart(kind, "ready", labels, series, null);
    }

    private static DashboardChart EmptyChart(string kind) => new(kind, "empty", [], [], EmptyMessage);
    private static DashboardChart UnavailableChart(string kind, string reason) => new(kind, "unavailable", [], [], "Not available", reason);

    private static string Digits(long value) => value.ToString(CultureInfo.InvariantCulture);

    private static bool InBucket(DateTime value, MonthBucket bucket) =>
        value.Year == bucket.Year && value.Month == bucket.Month && value <= bucket.CutoffUtc;

    private static IReadOnlyList<MonthBucket> BuildBuckets(int count, DateTimeOffset now, bool includeYear)
    {
        var first = new DateTime(now.Year, now.Month, 1);
        return Enumerable.Range(0, count)
            .Select(index => first.AddMonths(index - (count - 1)))
            .Select(date =>
            {
                var shortLabel = date.ToString("MMM", CultureInfo.InvariantCulture);
                var longLabel = includeYear ? date.ToString("MMM yyyy", CultureInfo.InvariantCulture) : shortLabel;
                return new MonthBucket(date.Year, date.Month, shortLabel, longLabel, Min(new DateTime(date.Year, date.Month, 1).AddMonths(1), now.UtcDateTime));
            })
            .ToArray();
    }

    private static DateTime Min(DateTime left, DateTime right) => left < right ? left : right;

    private sealed record MonthBucket(int Year, int Month, string Label, string LongLabel, DateTime CutoffUtc);
}

internal sealed record DashboardAccessScope(Guid InstitutionId, bool AllBranches, IReadOnlyList<Guid> BranchIds)
{
    internal static DashboardAccessScope? From(IReadOnlyList<AccessGrant> access)
    {
        if (access.Count == 0) return null;
        return new DashboardAccessScope(
            access[0].InstitutionId,
            access.Any(grant => grant.InstitutionWide),
            access.Where(grant => grant.BranchId.HasValue).Select(grant => grant.BranchId!.Value).Distinct().ToArray());
    }
}

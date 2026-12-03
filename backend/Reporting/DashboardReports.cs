using System.Globalization;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Transactions;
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
    IReadOnlyDictionary<string, DashboardChart> Charts,
    IReadOnlyDictionary<string, DashboardTable> Tables,
    DashboardFilterOptions FilterOptions);

public sealed record DashboardTable(string State, IReadOnlyList<string> Columns, IReadOnlyList<IReadOnlyList<string>> Rows);
public sealed record DashboardFilterOption(string Value, string Label);
public sealed record DashboardFilterOptions(IReadOnlyList<DashboardFilterOption> Branches, IReadOnlyList<DashboardFilterOption> Products, IReadOnlyList<DashboardFilterOption> ClientTypes);

public sealed class DashboardReports(EnterpriseDbContext db, RoleGrantReader grants)
{
    private const string Permission = "dashboard.members.view";
    private const string EmptyMessage = "No data available yet";
    private const string Teal = "#0F766E";
    private const string Terracotta = "#C45B45";
    private const string Slate = "#334155";

    private sealed record ClientRow(DateTimeOffset JoinedAt, string Status);
    private sealed record LoanRow(DateTimeOffset? DisbursedAt, long PrincipalAmountMinor, string Status, Guid? ClientId, string Product, int TermMonths);
    private sealed record LoanAccountRow(Guid ClientId, decimal Balance, int OverdueDays, string Status, string ProductName, int Tenure);
    private sealed record ApplicationStageRow(string Stage);
    private sealed record CashFlowRow(DateOnly TransactionDate, long DebitMinorUnits, long CreditMinorUnits);

    public async Task<DashboardReport?> ReadAsync(Guid userId, CancellationToken cancellationToken, Guid? branchId = null, string? product = null, DateTimeOffset? startDate = null, DateTimeOffset? endDate = null, string? clientType = null)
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
        if (branchId.HasValue && !allBranches && !branchIds.Contains(branchId.Value)) return null;
        var now = DateTimeOffset.UtcNow;
        var monthStart = new DateTimeOffset(now.Year, now.Month, 1, 0, 0, 0, TimeSpan.Zero);
        List<Guid>? productClientIds = null;
        if (!string.IsNullOrWhiteSpace(product))
        {
            productClientIds = await (from account in db.LoanAccounts.AsNoTracking()
                                      join client in db.Clients.AsNoTracking() on account.ClientId equals client.Id
                                      where account.InstitutionId == institutionId && account.ProductName == product &&
                                          client.InstitutionId == institutionId &&
                                          (branchId.HasValue ? client.BranchId == branchId : allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value)))
                                      select client.Id)
                .Distinct()
                .ToListAsync(cancellationToken);
        }

        var clientsQuery = db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (branchId.HasValue ? client.BranchId == branchId : allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))) &&
                (!startDate.HasValue || client.JoinedAt >= startDate.Value) && (!endDate.HasValue || client.JoinedAt < endDate.Value) &&
                (string.IsNullOrWhiteSpace(clientType) || client.ClientType == clientType));
        if (productClientIds is not null) clientsQuery = clientsQuery.Where(client => productClientIds.Contains(client.Id));
        var clients = await clientsQuery.Select(client => new ClientRow(client.JoinedAt, client.Status)).ToListAsync(cancellationToken);

        var scopedClientIds = await db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (branchId.HasValue ? client.BranchId == branchId : allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))))
            .Select(client => client.Id)
            .ToListAsync(cancellationToken);
        var clientIdSet = scopedClientIds.ToHashSet();
        var filteredClientIdsQuery = db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (branchId.HasValue ? client.BranchId == branchId : allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))) &&
                (!startDate.HasValue || client.JoinedAt >= startDate.Value) && (!endDate.HasValue || client.JoinedAt < endDate.Value) &&
                (string.IsNullOrWhiteSpace(clientType) || client.ClientType == clientType));
        if (productClientIds is not null) filteredClientIdsQuery = filteredClientIdsQuery.Where(client => productClientIds.Contains(client.Id));
        var filteredClientIds = await filteredClientIdsQuery.Select(client => client.Id).ToListAsync(cancellationToken);
        var filteredClientIdSet = filteredClientIds.ToHashSet();

        var loans = await db.Loans.AsNoTracking()
            .Where(loan => loan.InstitutionId == institutionId &&
                (branchId.HasValue ? loan.BranchId == branchId : allBranches || (loan.BranchId.HasValue && branchIds.Contains(loan.BranchId.Value))) &&
                (product == null || loan.Product == product) &&
                (!startDate.HasValue || (loan.DisbursedAt.HasValue && loan.DisbursedAt.Value >= startDate.Value)) &&
                (!endDate.HasValue || (loan.DisbursedAt.HasValue && loan.DisbursedAt.Value < endDate.Value)))
            .Select(loan => new LoanRow(loan.DisbursedAt, loan.PrincipalAmountMinor, loan.Status, loan.ClientId, loan.Product, loan.TermMonths))
            .ToListAsync(cancellationToken);
        var scopedLoans = loans.Where(loan => loan.ClientId.HasValue && clientIdSet.Contains(loan.ClientId.Value)).ToList();
        var disbursedLoans = scopedLoans.Where(loan => loan.DisbursedAt.HasValue).ToList();

        var hasUnsupportedCashFlowFilter = !string.IsNullOrWhiteSpace(product) || !string.IsNullOrWhiteSpace(clientType);
        var cashFlowRows = hasUnsupportedCashFlowFilter
            ? []
            : await (from transaction in db.FinancialTransactions.AsNoTracking()
                     join journal in db.JournalEntries.AsNoTracking()
                         on transaction.Id equals journal.TransactionId
                     join line in db.JournalLines.AsNoTracking()
                         on journal.Id equals line.JournalEntryId
                     join ledger in db.CoaLedgers.AsNoTracking()
                         on line.LedgerId equals ledger.Id
                     where transaction.InstitutionId == institutionId &&
                         transaction.Status == TransactionStatus.Posted && transaction.PostedAt.HasValue &&
                         transaction.ReversalOfId == null && transaction.ReversedById == null &&
                         (branchId.HasValue
                             ? transaction.BranchId == branchId
                             : allBranches || (transaction.BranchId.HasValue && branchIds.Contains(transaction.BranchId.Value))) &&
                         journal.InstitutionId == institutionId && line.InstitutionId == institutionId &&
                         ledger.InstitutionId == institutionId && ledger.BankCashAccountId.HasValue &&
                         db.CashBankAccounts.Any(cashAccount => cashAccount.Id == ledger.BankCashAccountId &&
                             cashAccount.InstitutionId == institutionId) &&
                         (!startDate.HasValue || transaction.ValueDate >= DateOnly.FromDateTime(startDate.Value.UtcDateTime)) &&
                         (!endDate.HasValue || transaction.ValueDate < DateOnly.FromDateTime(endDate.Value.UtcDateTime))
                     select new CashFlowRow(transaction.ValueDate, line.DebitMinorUnits, line.CreditMinorUnits))
                .ToListAsync(cancellationToken);

        var overdueLoanClients = await db.LoanAccounts.AsNoTracking()
            .Where(account => account.InstitutionId == institutionId && account.OverdueDays > 0 && filteredClientIdSet.Contains(account.ClientId))
            .Select(account => account.ClientId)
            .Distinct()
            .LongCountAsync(cancellationToken);

        // The owner-approved current-balance basis uses the same client scope as
        // clientsWithOverdueLoanAccounts. Positive balances follow the existing
        // loan outstanding report precedent.
        var loanAccounts = await db.LoanAccounts.AsNoTracking()
            .Where(account => account.InstitutionId == institutionId && filteredClientIdSet.Contains(account.ClientId) &&
                (product == null || account.ProductName == product))
            .Select(account => new LoanAccountRow(account.ClientId, account.Balance, account.OverdueDays, account.Status, account.ProductName, account.Tenure))
            .ToListAsync(cancellationToken);
        var outstandingLoanPrincipal = ToMinorUnits(loanAccounts
            .Where(account => account.Balance > 0m)
            .Aggregate(0m, (total, account) => checked(total + account.Balance)));
        var principalInArrears = ToMinorUnits(loanAccounts
            .Where(account => account.Balance > 0m && account.OverdueDays > 0)
            .Aggregate(0m, (total, account) => checked(total + account.Balance)));

        var activeLoanMembers = scopedLoans
            .Where(loan => loan.Status == "ACTIVE" && loan.ClientId.HasValue && filteredClientIdSet.Contains(loan.ClientId.Value))
            .Select(loan => loan.ClientId!.Value)
            .Distinct()
            .LongCount();

        var loanApplicationsRecorded = await db.LoanApplications.AsNoTracking()
            .Where(application => application.InstitutionId == institutionId &&
                clientIdSet.Contains(application.ClientId) &&
                (product == null || application.ProductName == product) &&
                (!startDate.HasValue || application.CreatedAt >= startDate.Value) && (!endDate.HasValue || application.CreatedAt < endDate.Value))
            .LongCountAsync(cancellationToken);
        var applicationStages = await db.LoanApplications.AsNoTracking()
            .Where(application => application.InstitutionId == institutionId && clientIdSet.Contains(application.ClientId) &&
                (product == null || application.ProductName == product) &&
                (!startDate.HasValue || application.CreatedAt >= startDate.Value) && (!endDate.HasValue || application.CreatedAt < endDate.Value))
            .Select(application => new ApplicationStageRow(application.Stage))
            .ToListAsync(cancellationToken);

        var metrics = new Dictionary<string, DashboardMetric>(StringComparer.Ordinal)
        {
            ["totalMembers"] = ReadyCount(clients.Count),
            ["activeMembers"] = ReadyCount(clients.Count(client => IsActiveClient(client.Status))),
            ["newMembersThisMonth"] = ReadyCount(clients.Count(client => client.JoinedAt >= monthStart)),
            ["membersWithActiveLoans"] = ReadyCount(activeLoanMembers),
            ["clientsWithOverdueLoanAccounts"] = ReadyCount(overdueLoanClients),
            ["outstandingLoanPrincipal"] = Ready(outstandingLoanPrincipal, "minor-units"),
            ["principalInArrears"] = Ready(principalInArrears, "minor-units"),
            ["loansDisbursed"] = ReadyCount(disbursedLoans.Count),
            ["amountDisbursedMinor"] = Ready(disbursedLoans.Aggregate(0L, (total, loan) => checked(total + loan.PrincipalAmountMinor)), "minor-units"),
            ["loanApplicationsRecorded"] = ReadyCount(loanApplicationsRecorded),
        };

        var charts = new Dictionary<string, DashboardChart>(StringComparer.Ordinal)
        {
            ["fundsInVsFundsOut"] = hasUnsupportedCashFlowFilter
                ? UnavailableChart("bar", "Cash transactions are not linked to the selected product or client-type filter.")
                : FundsInVsFundsOutChart(cashFlowRows, now),
            ["totalSavingsSharesLoans"] = UnavailableChart("bar", "Savings balances and share capital are not recorded in the local schema."),
            ["riskSnapshotParBuckets"] = UnavailableChart("bar", "PAR cutoffs and basis are not approved, and arrears amounts are not recorded in the local schema."),
            ["memberGrowth"] = MemberGrowthChart(clients, now),
            ["memberActivity"] = MemberActivityChart(clients),
            ["loanParticipation"] = LoanParticipationChart(clients.Count, activeLoanMembers),
            ["loanDisbursementTrends"] = LoanDisbursementTrendsChart(disbursedLoans, now),
            ["loanDisbursementsByProduct"] = LoanDisbursementsByProductChart(disbursedLoans),
            ["loanApplicationsByStage"] = LoanApplicationsByStageChart(applicationStages),
            ["loanTransactionsAmount"] = UnavailableChart("bar", "Repayment transactions are not recorded in the local schema."),
            ["defaultsByLoanProduct"] = DefaultsByLoanProductChart(loanAccounts),
            ["portfolioAtRisk"] = UnavailableChart("bar", "PAR cutoffs and basis are not approved, and arrears amounts are not recorded in the local schema."),
        };

        var tables = new Dictionary<string, DashboardTable>(StringComparer.Ordinal)
        {
            ["loanProductInsights"] = LoanProductInsightsTable(loanAccounts),
            ["loanParSummary"] = UnavailableTable(
                ["Bucket (DPD)", "Number of Member(s)", "Number of Loan(s)", "Amount at Risk (p)", "PAR %", "Overdue Amount"],
                ["Current", "1-30 days", "30-90 days", "90+ days", "Total"]),
            ["loanLossRatios"] = UnavailableTable(["Ratio", "Value"], ["Charge-off Ratio", "Recovery Ratio", "Net Charge-off Ratio", "Annual Loss Rate"]),
            ["loanGuarantorExposure"] = UnavailableTable(["Guarantor", "Loans Guaranteed", "Self Loans Guaranteed", "Total Exposure", "Loans in Arrears"], []),
            ["churnedMembersByGender"] = UnavailableTable(["Gender", "# of Churned Members"], ["Male", "Female", "Not Defined", "Total"]),
        };

        var allowedBranches = await db.Branches.AsNoTracking()
            .Where(branch => branch.InstitutionId == institutionId && branch.IsActive &&
                (allBranches || branchIds.Contains(branch.Id)))
            .OrderBy(branch => branch.Name)
            .Select(branch => new DashboardFilterOption(branch.Id.ToString(), branch.Name))
            .ToListAsync(cancellationToken);
        var allowedProducts = await db.Loans.AsNoTracking()
            .Where(loan => loan.InstitutionId == institutionId &&
                (allBranches || (loan.BranchId.HasValue && branchIds.Contains(loan.BranchId.Value))))
            .Select(loan => loan.Product)
            .Distinct()
            .OrderBy(value => value)
            .Select(value => new DashboardFilterOption(value, value))
            .ToListAsync(cancellationToken);
        var allowedClientTypes = await db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))))
            .Select(client => client.ClientType)
            .Distinct()
            .OrderBy(value => value)
            .Select(value => new DashboardFilterOption(value, value))
            .ToListAsync(cancellationToken);

        return new DashboardReport(now.UtcDateTime.ToString("o", CultureInfo.InvariantCulture), metrics, charts, tables,
            new DashboardFilterOptions(allowedBranches, allowedProducts, allowedClientTypes));
    }

    private static DashboardTable LoanProductInsightsTable(IReadOnlyList<LoanAccountRow> loanAccounts)
    {
        var rows = loanAccounts.GroupBy(account => ProductKey(account.ProductName), StringComparer.OrdinalIgnoreCase)
            .OrderBy(group => group.Key, StringComparer.OrdinalIgnoreCase)
            .Select(group => (IReadOnlyList<string>)[
                group.Key,
                Digits(group.LongCount()),
                Digits(group.LongCount(IsDefaultLoan)),
                group.Any(account => account.Tenure > 0)
                    ? group.Where(account => account.Tenure > 0).Average(account => account.Tenure).ToString("F2", CultureInfo.InvariantCulture)
                    : "—"])
            .ToList();
        rows.Add(["Total", Digits(loanAccounts.Count), Digits(loanAccounts.LongCount(IsDefaultLoan)), loanAccounts.Count == 0 ? "0" : "—"]);
        return new DashboardTable("ready", ["Product(s)", "Number of Loans", "Number of Default(s)", "Average Period"], rows);
    }

    private static DashboardChart DefaultsByLoanProductChart(IReadOnlyList<LoanAccountRow> accounts)
    {
        var defaults = accounts.Where(IsDefaultLoan)
            .GroupBy(account => ProductKey(account.ProductName), StringComparer.OrdinalIgnoreCase)
            .OrderBy(group => group.Key, StringComparer.OrdinalIgnoreCase)
            .ToArray();
        if (defaults.Length == 0) return EmptyChart("bar");
        return ReadyChart("bar", defaults.Select(group => group.Key).ToArray(),
            [new DashboardSeries("Defaults", defaults.Select(group => Digits(group.LongCount())).ToArray(), "count", Terracotta)]);
    }

    private static DashboardChart FundsInVsFundsOutChart(IReadOnlyList<CashFlowRow> rows, DateTimeOffset now)
    {
        var buckets = BuildBuckets(6, now, includeYear: false);
        var fundsIn = buckets.Select(bucket => Digits(rows
            .Where(row => row.TransactionDate.Year == bucket.Year && row.TransactionDate.Month == bucket.Month)
            .Aggregate(0L, (total, row) => checked(total + row.DebitMinorUnits)))).ToArray();
        var fundsOut = buckets.Select(bucket => Digits(rows
            .Where(row => row.TransactionDate.Year == bucket.Year && row.TransactionDate.Month == bucket.Month)
            .Aggregate(0L, (total, row) => checked(total + row.CreditMinorUnits)))).ToArray();
        return ReadyChart("bar", buckets.Select(bucket => bucket.Label).ToArray(),
        [
            new DashboardSeries("Funds In", fundsIn, "minor-units", Teal),
            new DashboardSeries("Funds Out", fundsOut, "minor-units", Terracotta),
        ]);
    }

    private static bool IsDefaultLoan(LoanAccountRow account)
    {
        var status = new string((account.Status ?? "").Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());
        return account.OverdueDays > 90 || status is "DEFAULTED" or "WRITTENOFF" or "NPL";
    }

    private static string ProductKey(string? product) =>
        string.IsNullOrWhiteSpace(product) ? "Unspecified" : product.Trim();

    private static DashboardTable UnavailableTable(IReadOnlyList<string> columns, IReadOnlyList<string> rowLabels) =>
        new("unavailable", columns, rowLabels.Select(label => (IReadOnlyList<string>)[label, .. Enumerable.Repeat("—", columns.Count - 1)]).ToArray());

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
        return ReadyChart("line", labels,
        [
            new DashboardSeries("Disbursed amount", amounts, "minor-units", Teal),
            new DashboardSeries("Disbursement count", counts, "count", Terracotta),
        ]);
    }

    private static DashboardChart LoanDisbursementsByProductChart(IReadOnlyList<LoanRow> loans)
    {
        var groups = loans.GroupBy(loan => string.IsNullOrWhiteSpace(loan.Product) ? "Unspecified" : loan.Product.Trim(), StringComparer.OrdinalIgnoreCase)
            .OrderBy(group => group.Key, StringComparer.OrdinalIgnoreCase)
            .ToArray();
        if (groups.Length == 0) return EmptyChart("bar");
        return ReadyChart("bar", groups.Select(group => group.Key).ToArray(),
        [new DashboardSeries("Amount disbursed", groups.Select(group => Digits(group.Aggregate(0L, (total, loan) => checked(total + loan.PrincipalAmountMinor)))).ToArray(), "minor-units", Terracotta)]);
    }

    private static DashboardChart LoanApplicationsByStageChart(IReadOnlyList<ApplicationStageRow> applications)
    {
        var groups = applications.GroupBy(application => string.IsNullOrWhiteSpace(application.Stage) ? "Unspecified" : application.Stage.Trim(), StringComparer.OrdinalIgnoreCase)
            .OrderBy(group => group.Key, StringComparer.OrdinalIgnoreCase)
            .ToArray();
        if (groups.Length == 0) return EmptyChart("bar");
        return ReadyChart("bar", groups.Select(group => group.Key).ToArray(),
        [new DashboardSeries("Applications", groups.Select(group => Digits(group.LongCount())).ToArray(), "count", Teal)]);
    }

    private static bool IsActiveClient(string? status) =>
        string.Equals(status, "ACTIVE", StringComparison.OrdinalIgnoreCase);

    private static DashboardMetric ReadyCount(long value) => Ready(value, "count");
    private static DashboardMetric Ready(long value, string format) => new("ready", Digits(value), format, null);
    private static DashboardMetric UnavailableCount(string reason) => new("unavailable", null, "count", reason);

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

    private static long ToMinorUnits(decimal majorCurrency) =>
        checked((long)decimal.Round(majorCurrency * 100m, 0, MidpointRounding.AwayFromZero));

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

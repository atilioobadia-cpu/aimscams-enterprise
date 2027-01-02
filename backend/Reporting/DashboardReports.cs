using System.Globalization;
using System.Text.Json;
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

public sealed record DashboardTable(string State, IReadOnlyList<string> Columns, IReadOnlyList<IReadOnlyList<string>> Rows, string? Reason = null);
public sealed record DashboardFilterOption(string Value, string Label);
public sealed record DashboardFilterOptions(
    IReadOnlyList<DashboardFilterOption> Branches,
    IReadOnlyList<DashboardFilterOption> Products,
    IReadOnlyList<DashboardFilterOption> ClientTypes,
    IReadOnlyList<DashboardFilterOption> Genders,
    IReadOnlyList<DashboardFilterOption> Ages);

public sealed class DashboardReports(EnterpriseDbContext db, RoleGrantReader grants)
{
    private const string Permission = "dashboard.members.view";
    private const string EmptyMessage = "No data available yet";
    private const string Teal = "#0F766E";
    private const string Terracotta = "#C45B45";
    private const string Slate = "#334155";

    private sealed record ClientRow(DateTimeOffset JoinedAt, string Status);
    private sealed record LoanRow(DateTimeOffset? DisbursedAt, long PrincipalAmountMinor, string Status, Guid? ClientId, string Product, int TermMonths);
    private sealed record LoanAccountRow(
        Guid Id, Guid ClientId, Guid? BranchId, decimal Balance, int OverdueDays,
        string Status, string ProductName, int Tenure, int GracePeriodBeforeArrear,
        int DaysBeforeNPA, bool ExcludeHolidaysOnArrears,
        long DisbursedPrincipalMinorUnits, long RepaidPrincipalMinorUnits,
        long WrittenOffPrincipalMinorUnits, long RecoveredAfterWriteOffMinorUnits);
    private sealed record ApplicationStageRow(string Stage);
    private sealed record CashFlowRow(DateOnly TransactionDate, long DebitMinorUnits, long CreditMinorUnits);
    private sealed record LoanTransactionRow(DateOnly TransactionDate, string Operation, long AmountMinorUnits, long PrincipalMinorUnits);
    private sealed record ParAccountRow(
        Guid ClientId, int DaysPastDue, long PrincipalOutstandingMinorUnits,
        long OverduePrincipalMinorUnits, long OverdueInterestMinorUnits)
    {
        public long OverdueAmountMinorUnits => checked(OverduePrincipalMinorUnits + OverdueInterestMinorUnits);
    }

    public async Task<DashboardReport?> ReadAsync(Guid userId, CancellationToken cancellationToken, Guid? branchId = null, string? product = null, DateTimeOffset? startDate = null, DateTimeOffset? endDate = null, string? clientType = null, string? gender = null, int? age = null)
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

        var needsProfile = !string.IsNullOrWhiteSpace(gender) || age.HasValue;
        var clientsQuery = db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (branchId.HasValue ? client.BranchId == branchId : allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))) &&
                (!startDate.HasValue || client.JoinedAt >= startDate.Value) && (!endDate.HasValue || client.JoinedAt < endDate.Value) &&
                (string.IsNullOrWhiteSpace(clientType) || client.ClientType == clientType));
        if (productClientIds is not null) clientsQuery = clientsQuery.Where(client => productClientIds.Contains(client.Id));
        var profileClients = needsProfile
            ? await clientsQuery
                .Select(client => new { client.Id, client.JoinedAt, client.Status, ProfileJson = (string?)client.ProfileJson })
                .ToListAsync(cancellationToken)
            : await clientsQuery
                .Select(client => new { client.Id, client.JoinedAt, client.Status, ProfileJson = (string?)null })
                .ToListAsync(cancellationToken);
        var matchingClients = needsProfile
            ? profileClients.Where(client => MatchesProfile(client.ProfileJson, gender, age, now)).ToList()
            : profileClients;
        var clients = matchingClients
            .Select(client => new ClientRow(client.JoinedAt, client.Status))
            .ToList();

        List<Guid> filteredClientIds;
        if (!startDate.HasValue && !endDate.HasValue)
        {
            filteredClientIds = matchingClients.Select(client => client.Id).ToList();
        }
        else
        {
            var filteredClientIdsQuery = db.Clients.AsNoTracking()
                .Where(client => client.InstitutionId == institutionId &&
                    (branchId.HasValue ? client.BranchId == branchId : allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))) &&
                    (string.IsNullOrWhiteSpace(clientType) || client.ClientType == clientType));
            if (productClientIds is not null) filteredClientIdsQuery = filteredClientIdsQuery.Where(client => productClientIds.Contains(client.Id));
            if (needsProfile)
            {
                var filteredProfileClients = await filteredClientIdsQuery
                    .Select(client => new { client.Id, client.ProfileJson })
                    .ToListAsync(cancellationToken);
                filteredClientIds = filteredProfileClients
                    .Where(client => MatchesProfile(client.ProfileJson, gender, age, now))
                    .Select(client => client.Id)
                    .ToList();
            }
            else
            {
                filteredClientIds = await filteredClientIdsQuery
                    .Select(client => client.Id)
                    .ToListAsync(cancellationToken);
            }
        }
        var filteredClientIdSet = filteredClientIds.ToHashSet();

        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(loan => loan.InstitutionId == institutionId &&
                (branchId.HasValue ? loan.BranchId == branchId : allBranches || (loan.BranchId.HasValue && branchIds.Contains(loan.BranchId.Value))) &&
                (product == null || loan.ProductName == product) &&
                (!startDate.HasValue || loan.CreatedAt >= startDate.Value) &&
                (!endDate.HasValue || loan.CreatedAt < endDate.Value))
            .Select(loan => new LoanRow(loan.CreatedAt, loan.DisbursedPrincipalMinorUnits > 0 ? loan.DisbursedPrincipalMinorUnits : loan.LoanAmount > 0 ? (long)(loan.LoanAmount * 100) : 0L, loan.Status, loan.ClientId, loan.ProductName, loan.Tenure))
            .ToListAsync(cancellationToken);
        var scopedLoans = loans.Where(loan => loan.ClientId.HasValue && filteredClientIdSet.Contains(loan.ClientId.Value)).ToList();
        // Keep the dashboard compatible with both the current LoanAccount ledger and
        // the persisted Loan records used by older/imported disbursements.  A current
        // account with the same client and principal is the authoritative copy.
        var legacyLoans = await db.Loans.AsNoTracking()
            .Where(loan => loan.InstitutionId == institutionId &&
                (branchId.HasValue ? loan.BranchId == branchId : allBranches || (loan.BranchId.HasValue && branchIds.Contains(loan.BranchId.Value))) &&
                filteredClientIdSet.Contains(loan.ClientId) &&
                (product == null || loan.Product == product) &&
                (!startDate.HasValue || loan.DisbursedAt >= startDate.Value) &&
                (!endDate.HasValue || loan.DisbursedAt < endDate.Value))
            .Select(loan => new LoanRow(loan.DisbursedAt, loan.PrincipalAmountMinor, loan.Status, loan.ClientId, loan.Product, 0))
            .ToListAsync(cancellationToken);
        var accountDisbursedLoans = scopedLoans.Where(loan => loan.PrincipalAmountMinor > 0 && loan.Status != "NEW").ToList();
        var disbursedLoans = accountDisbursedLoans
            .Concat(legacyLoans.Where(legacy => legacy.DisbursedAt.HasValue && !accountDisbursedLoans.Any(account =>
                account.ClientId == legacy.ClientId && account.PrincipalAmountMinor == legacy.PrincipalAmountMinor)))
            .ToList();

        var hasUnsupportedCashFlowFilter = !string.IsNullOrWhiteSpace(product) || !string.IsNullOrWhiteSpace(clientType) ||
            !string.IsNullOrWhiteSpace(gender) || age.HasValue;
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

        var loanAccounts = await db.LoanAccounts.AsNoTracking()
            .Where(account => account.InstitutionId == institutionId && filteredClientIdSet.Contains(account.ClientId) &&
                (product == null || account.ProductName == product))
            .Select(account => new LoanAccountRow(
                account.Id, account.ClientId, account.BranchId, account.Balance, account.OverdueDays,
                account.Status, account.ProductName, account.Tenure, account.GracePeriodBeforeArrear,
                account.DaysBeforeNPA, account.ExcludeHolidaysOnArrears,
                account.DisbursedPrincipalMinorUnits, account.RepaidPrincipalMinorUnits,
                account.WrittenOffPrincipalMinorUnits, account.RecoveredAfterWriteOffMinorUnits))
            .ToListAsync(cancellationToken);
        var outstandingLoanPrincipal = ToMinorUnits(loanAccounts
            .Where(account => account.Balance > 0m)
            .Aggregate(0m, (total, account) => checked(total + account.Balance)));
        var totalSavingsBalanceMinor = filteredClientIdSet.Count == 0
            ? 0L
            : await db.SavingsAccounts.AsNoTracking()
                .Where(account => account.InstitutionId == institutionId && filteredClientIdSet.Contains(account.ClientId))
                .SumAsync(account => account.BalanceMinorUnits, cancellationToken);
        var totalShareCapitalPaidMinor = filteredClientIdSet.Count == 0
            ? 0L
            : await db.ShareAccounts.AsNoTracking()
                .Where(account => account.InstitutionId == institutionId && filteredClientIdSet.Contains(account.ClientId))
                .SumAsync(account => account.TotalPaidMinorUnits, cancellationToken);
        var loanAccountIds = loanAccounts.Select(account => account.Id).ToArray();
        var loanLossEvents = loanAccountIds.Length == 0
            ? []
            : await db.FinancialTransactions.AsNoTracking()
                .Where(transaction => transaction.InstitutionId == institutionId &&
                    transaction.Status == TransactionStatus.Posted && transaction.PostedAt.HasValue &&
                    transaction.ReversalOfId == null && transaction.ReversedById == null &&
                    transaction.LoanAccountId.HasValue && loanAccountIds.Contains(transaction.LoanAccountId.Value) &&
                    (transaction.LoanOperation == "DISBURSEMENT" || transaction.LoanOperation == "REPAYMENT" ||
                     transaction.LoanOperation == "WRITE_OFF" || transaction.LoanOperation == "RECOVERY"))
                .Select(transaction => new LoanLossRatioEvent(
                    transaction.LoanAccountId!.Value, transaction.ValueDate,
                    transaction.LoanOperation!, transaction.LoanPrincipalMinorUnits))
                .ToListAsync(cancellationToken);
        var lossPeriodEndExclusive = endDate.HasValue
            ? DateOnly.FromDateTime(endDate.Value.UtcDateTime)
            : LoanDelinquencyService.EastAfricaToday(now).AddDays(1);
        var lossPeriodStart = startDate.HasValue
            ? DateOnly.FromDateTime(startDate.Value.UtcDateTime)
            : lossPeriodEndExclusive.AddMonths(-12);
        var loanLossRatios = lossPeriodEndExclusive > lossPeriodStart
            ? LoanLossRatioCalculator.Calculate(
                loanAccounts.Select(account => new LoanLossRatioAccount(
                    account.Id, ToMinorUnits(account.Balance), account.DisbursedPrincipalMinorUnits, account.RepaidPrincipalMinorUnits,
                    account.WrittenOffPrincipalMinorUnits, account.RecoveredAfterWriteOffMinorUnits)).ToArray(),
                loanLossEvents, lossPeriodStart, lossPeriodEndExclusive)
            : new LoanLossRatioResult(false, "Select a valid reporting period.",
                [["Charge-off Ratio", "—"], ["Recovery Ratio", "—"],
                 ["Net Charge-off Ratio", "—"], ["Annual Loss Rate", "—"]]);
        var loanTransactionRows = await (from transaction in db.FinancialTransactions.AsNoTracking()
                                         join account in db.LoanAccounts.AsNoTracking() on transaction.LoanAccountId equals account.Id
                                         join client in db.Clients.AsNoTracking() on account.ClientId equals client.Id
                                         where transaction.InstitutionId == institutionId &&
                                             transaction.Status == TransactionStatus.Posted && transaction.PostedAt.HasValue &&
                                             transaction.ReversalOfId == null && transaction.ReversedById == null &&
                                             transaction.LoanOperation != null &&
                                             (transaction.LoanOperation == "DISBURSEMENT" || transaction.LoanOperation == "REPAYMENT") &&
                                             account.InstitutionId == institutionId && client.InstitutionId == institutionId &&
                                             filteredClientIdSet.Contains(client.Id) &&
                                             (product == null || account.ProductName == product) &&
                                             (branchId.HasValue ? transaction.BranchId == branchId : allBranches ||
                                                 (transaction.BranchId.HasValue && branchIds.Contains(transaction.BranchId.Value))) &&
                                             (!startDate.HasValue || transaction.ValueDate >= DateOnly.FromDateTime(startDate.Value.UtcDateTime)) &&
                                             (!endDate.HasValue || transaction.ValueDate < DateOnly.FromDateTime(endDate.Value.UtcDateTime))
                                         select new LoanTransactionRow(transaction.ValueDate, transaction.LoanOperation!,
                                             transaction.AmountMinorUnits, transaction.LoanPrincipalMinorUnits))
            .ToListAsync(cancellationToken);

        var reportAsOfDate = endDate.HasValue
            ? DateOnly.FromDateTime(endDate.Value.UtcDateTime)
            : LoanDelinquencyService.EastAfricaToday(now);
        var eligibleParAccounts = loanAccounts.Where(account =>
                account.Balance > 0m && account.Status is not ("NEW" or "CLOSED" or "WRITTEN_OFF"))
            .ToList();
        var eligibleParAccountIds = eligibleParAccounts.Select(account => account.Id).ToArray();
        var parSchedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && eligibleParAccountIds.Contains(item.LoanAccountId))
            .ToListAsync(cancellationToken);
        var schedulesByLoan = parSchedules.GroupBy(item => item.LoanAccountId)
            .ToDictionary(group => group.Key, group => group.ToList());
        var holidays = await db.Holidays.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.HolidayDate <= reportAsOfDate)
            .Select(item => new { item.BranchId, item.HolidayDate })
            .ToListAsync(cancellationToken);
        var missingParSchedule = eligibleParAccounts.Any(account =>
            !schedulesByLoan.TryGetValue(account.Id, out var loanSchedule) || loanSchedule.Count == 0);
        var parRows = eligibleParAccounts
            .Where(account => schedulesByLoan.TryGetValue(account.Id, out var loanSchedule) && loanSchedule.Count > 0)
            .Select(account =>
            {
                var loanSchedule = schedulesByLoan[account.Id];
                var loan = new LoanAccount
                {
                    Id = account.Id,
                    ClientId = account.ClientId,
                    BranchId = account.BranchId,
                    GracePeriodBeforeArrear = account.GracePeriodBeforeArrear,
                    DaysBeforeNPA = account.DaysBeforeNPA,
                    ExcludeHolidaysOnArrears = account.ExcludeHolidaysOnArrears,
                };
                var holidayDates = holidays.Where(item => item.BranchId == null || item.BranchId == account.BranchId)
                    .Select(item => item.HolidayDate).ToHashSet();
                var snapshot = LoanDelinquencyService.Calculate(loan, loanSchedule, reportAsOfDate, holidayDates);
                return new ParAccountRow(account.ClientId, snapshot.DaysPastDue,
                    loanSchedule.Sum(item => item.PrincipalDueMinorUnits - item.PrincipalPaidMinorUnits),
                    snapshot.OverduePrincipalMinorUnits, snapshot.OverdueInterestMinorUnits);
            })
            .ToList();

        var overdueLoanClients = parRows.Where(account => account.DaysPastDue > 0)
            .Select(account => account.ClientId).Distinct().LongCount();
        var principalInArrears = parRows.Where(account => account.DaysPastDue > 0)
            .Sum(account => account.OverduePrincipalMinorUnits);
        var parUnavailableReason = "PAR and scheduled arrears are unavailable because one or more open loan accounts have no persisted repayment schedule.";
        var loanParSummary = missingParSchedule
            ? UnavailableTable(
                ["Bucket (DPD)", "Number of Member(s)", "Number of Loan(s)", "Amount at Risk (p)", "PAR %", "Overdue Amount"],
                ["Current", "1-30 days", "31-90 days", "91+ days", "Total"])
            : LoanParSummaryTable(parRows);
        var parChart = missingParSchedule
            ? UnavailableChart("bar", parUnavailableReason)
            : LoanParChart(parRows);

        var activeLoanMembers = scopedLoans.Concat(legacyLoans)
            .Where(loan => loan.Status == "ACTIVE" && loan.ClientId.HasValue && filteredClientIdSet.Contains(loan.ClientId.Value))
            .Select(loan => loan.ClientId!.Value)
            .Distinct()
            .LongCount();

        var applicationStages = await db.LoanApplications.AsNoTracking()
            .Where(application => application.InstitutionId == institutionId && filteredClientIdSet.Contains(application.ClientId) &&
                (product == null || application.ProductName == product) &&
                (!startDate.HasValue || application.CreatedAt >= startDate.Value) && (!endDate.HasValue || application.CreatedAt < endDate.Value))
            .Select(application => new ApplicationStageRow(application.Stage))
            .ToListAsync(cancellationToken);
        var loanApplicationsRecorded = (long)applicationStages.Count;

        var metrics = new Dictionary<string, DashboardMetric>(StringComparer.Ordinal)
        {
            ["totalMembers"] = ReadyCount(clients.Count),
            ["activeMembers"] = ReadyCount(clients.Count(client => IsActiveClient(client.Status))),
            ["newMembersThisMonth"] = ReadyCount(clients.Count(client => client.JoinedAt >= monthStart)),
            ["membersWithActiveLoans"] = ReadyCount(activeLoanMembers),
            ["clientsWithOverdueLoanAccounts"] = missingParSchedule
                ? UnavailableCount(parUnavailableReason)
                : ReadyCount(overdueLoanClients),
            ["outstandingLoanPrincipal"] = Ready(outstandingLoanPrincipal, "minor-units"),
            ["principalInArrears"] = missingParSchedule
                ? new DashboardMetric("unavailable", null, "minor-units", parUnavailableReason)
                : Ready(principalInArrears, "minor-units"),
            ["loansDisbursed"] = ReadyCount(disbursedLoans.Count),
            ["amountDisbursedMinor"] = Ready(disbursedLoans.Aggregate(0L, (total, loan) => checked(total + loan.PrincipalAmountMinor)), "minor-units"),
            ["loanApplicationsRecorded"] = ReadyCount(loanApplicationsRecorded),
            ["totalDefaults"] = ReadyCount(loanAccounts.LongCount(IsDefaultLoan)),
        };

        var charts = new Dictionary<string, DashboardChart>(StringComparer.Ordinal)
        {
            ["fundsInVsFundsOut"] = hasUnsupportedCashFlowFilter
                ? UnavailableChart("bar", "Cash transactions are not linked to the selected member or product filters.")
                : FundsInVsFundsOutChart(cashFlowRows, now),
            ["totalSavingsSharesLoans"] = PortfolioBalancesChart(
                totalSavingsBalanceMinor, totalShareCapitalPaidMinor, outstandingLoanPrincipal),
            ["riskSnapshotParBuckets"] = parChart,
            ["memberGrowth"] = MemberGrowthChart(clients, now),
            ["memberActivity"] = MemberActivityChart(clients),
            ["loanParticipation"] = LoanParticipationChart(clients.Count, activeLoanMembers),
            ["loanDisbursementTrends"] = LoanDisbursementTrendsChart(disbursedLoans, now),
            ["loanDisbursementsByProduct"] = LoanDisbursementsByProductChart(disbursedLoans),
            ["loanApplicationsByStage"] = LoanApplicationsByStageChart(applicationStages),
            ["loanTransactionsAmount"] = LoanTransactionsAmountChart(loanTransactionRows, now),
            ["defaultsByLoanProduct"] = DefaultsByLoanProductChart(loanAccounts),
            ["portfolioAtRisk"] = parChart,
        };

        var tables = new Dictionary<string, DashboardTable>(StringComparer.Ordinal)
        {
            ["loanProductInsights"] = LoanProductInsightsTable(loanAccounts),
            ["loanParSummary"] = loanParSummary,
            ["loanLossRatios"] = new DashboardTable(
                loanLossRatios.Available ? "ready" : "unavailable",
                ["Ratio", "Value"], loanLossRatios.Rows, loanLossRatios.Reason),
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

        var filterClientsQuery = db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institutionId &&
                (branchId.HasValue ? client.BranchId == branchId : allBranches || (client.BranchId.HasValue && branchIds.Contains(client.BranchId.Value))))
            .Select(client => client.ProfileJson);
        var filterProfiles = await filterClientsQuery.ToListAsync(cancellationToken);
        var allowedGenders = new[] { "Male", "Female", "Custom" }
            .Concat(filterProfiles
                .Select(profile => ProfileValue(profile, "gender"))
                .Where(value => !string.IsNullOrWhiteSpace(value))
                .Select(value => value!))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(value => value, StringComparer.OrdinalIgnoreCase)
            .Select(value => new DashboardFilterOption(value, value))
            .ToList();
        var allowedAges = filterProfiles
            .Select(profile => ProfileAge(profile, now))
            .Where(value => value.HasValue)
            .Select(value => value!.Value)
            .Distinct()
            .OrderBy(value => value)
            .Select(value => new DashboardFilterOption(value.ToString(CultureInfo.InvariantCulture), $"{value} years"))
            .ToList();

        return new DashboardReport(now.UtcDateTime.ToString("o", CultureInfo.InvariantCulture), metrics, charts, tables,
            new DashboardFilterOptions(allowedBranches, allowedProducts, allowedClientTypes, allowedGenders, allowedAges));
    }

    private static bool MatchesProfile(string? profileJson, string? gender, int? age, DateTimeOffset asOf)
    {
        if (!string.IsNullOrWhiteSpace(gender) && !string.Equals(ProfileValue(profileJson, "gender"), gender.Trim(), StringComparison.OrdinalIgnoreCase))
            return false;
        return !age.HasValue || ProfileAge(profileJson, asOf) == age;
    }

    private static string? ProfileValue(string? profileJson, string key)
    {
        if (string.IsNullOrWhiteSpace(profileJson)) return null;
        try
        {
            using var document = JsonDocument.Parse(profileJson);
            if (document.RootElement.ValueKind != JsonValueKind.Object) return null;
            foreach (var property in document.RootElement.EnumerateObject())
            {
                if (!string.Equals(property.Name, key, StringComparison.OrdinalIgnoreCase)) continue;
                return property.Value.ValueKind switch
                {
                    JsonValueKind.String => property.Value.GetString()?.Trim(),
                    JsonValueKind.Number => property.Value.GetRawText(),
                    _ => null,
                };
            }
        }
        catch (JsonException)
        {
            return null;
        }
        return null;
    }

    private static int? ProfileAge(string? profileJson, DateTimeOffset asOf)
    {
        var dateOfBirth = ProfileValue(profileJson, "dateOfBirth");
        if (string.IsNullOrWhiteSpace(dateOfBirth) ||
            !DateOnly.TryParse(dateOfBirth, CultureInfo.InvariantCulture, DateTimeStyles.None, out var birthDate)) return null;
        var today = DateOnly.FromDateTime(asOf.UtcDateTime);
        if (birthDate > today) return null;
        var age = today.Year - birthDate.Year;
        if (birthDate > today.AddYears(-age)) age--;
        return age;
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

    private static DashboardTable LoanParSummaryTable(IReadOnlyList<ParAccountRow> accounts)
    {
        string Bucket(ParAccountRow account) => account.DaysPastDue switch
        {
            <= 0 => "Current",
            <= 30 => "1-30 days",
            <= 90 => "31-90 days",
            _ => "91+ days",
        };

        var labels = new[] { "Current", "1-30 days", "31-90 days", "91+ days" };
        var portfolio = accounts.Sum(account => account.PrincipalOutstandingMinorUnits);
        var rows = labels.Select(label =>
        {
            var bucket = accounts.Where(account => Bucket(account) == label).ToArray();
            var principal = bucket.Sum(account => account.PrincipalOutstandingMinorUnits);
            var overdue = bucket.Sum(account => account.OverdueAmountMinorUnits);
            var percentage = portfolio == 0 ? 0m : (decimal)principal * 100m / portfolio;
            return (IReadOnlyList<string>)[
                label,
                Digits(bucket.Select(account => account.ClientId).Distinct().LongCount()),
                Digits(bucket.LongLength),
                Money(principal),
                percentage.ToString("F2", CultureInfo.InvariantCulture),
                Money(overdue),
            ];
        }).ToList();
        rows.Add([
            "Total",
            Digits(accounts.Select(account => account.ClientId).Distinct().LongCount()),
            Digits(accounts.Count),
            Money(portfolio),
            portfolio == 0 ? "0.00" : "100.00",
            Money(accounts.Sum(account => account.OverdueAmountMinorUnits)),
        ]);
        return new DashboardTable("ready",
            ["Bucket (DPD)", "Number of Member(s)", "Number of Loan(s)", "Amount at Risk (p)", "PAR %", "Overdue Amount"], rows);
    }

    private static DashboardChart LoanParChart(IReadOnlyList<ParAccountRow> accounts)
    {
        if (accounts.Count == 0) return EmptyChart("bar");
        var labels = new[] { "Current", "1-30 days", "31-90 days", "91+ days" };
        var values = labels.Select(label => Digits(accounts
            .Where(account => (account.DaysPastDue switch
            {
                <= 0 => "Current",
                <= 30 => "1-30 days",
                <= 90 => "31-90 days",
                _ => "91+ days",
            }) == label)
            .Sum(account => account.PrincipalOutstandingMinorUnits))).ToArray();
        return ReadyChart("bar", labels,
            [new DashboardSeries("Outstanding principal", values, "minor-units", Terracotta)]);
    }

    private static DashboardChart PortfolioBalancesChart(
        long savingsBalanceMinor, long shareCapitalPaidMinor, long outstandingLoanPrincipalMinor) =>
        ReadyChart("bar",
            ["Savings balance", "Share capital paid", "Outstanding loan principal"],
            [new DashboardSeries("Portfolio amount", [
                Digits(savingsBalanceMinor),
                Digits(shareCapitalPaidMinor),
                Digits(outstandingLoanPrincipalMinor),
            ], "minor-units", Teal)]);

    private static DashboardChart LoanTransactionsAmountChart(IReadOnlyList<LoanTransactionRow> rows, DateTimeOffset now)
    {
        var buckets = BuildBuckets(12, now, includeYear: true);
        var disbursements = buckets.Select(bucket => Digits(rows
            .Where(row => row.Operation == "DISBURSEMENT" && row.TransactionDate.Year == bucket.Year && row.TransactionDate.Month == bucket.Month)
            .Sum(row => row.PrincipalMinorUnits))).ToArray();
        var repayments = buckets.Select(bucket => Digits(rows
            .Where(row => row.Operation == "REPAYMENT" && row.TransactionDate.Year == bucket.Year && row.TransactionDate.Month == bucket.Month)
            .Sum(row => row.AmountMinorUnits))).ToArray();
        return ReadyChart("bar", buckets.Select(bucket => bucket.Label).ToArray(),
        [
            new DashboardSeries("Disburse", disbursements, "minor-units", Terracotta),
            new DashboardSeries("Repayment", repayments, "minor-units", Teal),
        ]);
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
        return ReadyChart("line", buckets.Select(bucket => bucket.Label).ToArray(),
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

    private static string Money(long minorUnits) => (minorUnits / 100m).ToString("N2", CultureInfo.InvariantCulture);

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
        var amounts = buckets.Select(b => Digits(disbursedLoans.Where(l => l.DisbursedAt.HasValue && InBucket(l.DisbursedAt.Value.UtcDateTime, b)).Aggregate(0L, (total, loan) => checked(total + loan.PrincipalAmountMinor)))).ToArray();
        var counts = buckets.Select(b => Digits(disbursedLoans.LongCount(l => l.DisbursedAt.HasValue && InBucket(l.DisbursedAt.Value.UtcDateTime, b)))).ToArray();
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

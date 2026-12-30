using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class DashboardReportsTests
{
    [Fact]
    public async Task Member_dashboard_gender_and_age_filters_use_scoped_client_profiles()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "PROFILE-FILTER" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institution,
            BranchId = branch,
            Permission = "dashboard.members.view",
        });
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var birthDate = today.AddYears(-31).AddDays(-1);
        var female = NewClient(institution, branch, "ACTIVE", DateTimeOffset.UtcNow, "profile-female");
        female.ProfileJson = $$"""{"gender":"Female","dateOfBirth":"{{birthDate:yyyy-MM-dd}}"}""";
        var male = NewClient(institution, branch, "ACTIVE", DateTimeOffset.UtcNow, "profile-male");
        male.ProfileJson = $$"""{"gender":"Male","dateOfBirth":"{{birthDate:yyyy-MM-dd}}"}""";
        var outOfScope = NewClient(institution, Guid.NewGuid(), "ACTIVE", DateTimeOffset.UtcNow, "profile-out-of-scope");
        outOfScope.ProfileJson = $$"""{"gender":"Other","dateOfBirth":"{{birthDate:yyyy-MM-dd}}"}""";
        db.Clients.AddRange(female, male, outOfScope);
        await db.SaveChangesAsync();

        var report = await new DashboardReports(db, new RoleGrantReader(db)).ReadAsync(
            userId, CancellationToken.None, gender: "female", age: 31);

        Assert.NotNull(report);
        AssertMetric(report, "totalMembers", "1", "count");
        Assert.Contains(report.FilterOptions.Genders, option => option.Value == "Female");
        Assert.Contains(report.FilterOptions.Genders, option => option.Value == "Male");
        Assert.DoesNotContain(report.FilterOptions.Genders, option => option.Value == "Other");
        Assert.Contains(report.FilterOptions.Ages, option => option.Value == "31");
    }

    [Fact]
    public async Task Reports_only_database_records_in_the_granted_institution_and_branch()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        db.Users.Add(new StaffUser
        {
            Id = userId,
            InstitutionId = institution,
            NormalizedUserName = "DASHBOARD",
        });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institution,
            BranchId = branch,
            Permission = "dashboard.members.view",
        });

        var clientOne = NewClient(institution, branch, "ACTIVE", now, "1");
        var clientTwo = NewClient(institution, branch, "INACTIVE", now.AddMonths(-2), "2");
        var otherBranchClient = NewClient(institution, Guid.NewGuid(), "ACTIVE", now.AddDays(-1), "3");
        var otherInstitutionClient = NewClient(Guid.NewGuid(), branch, "ACTIVE", now.AddDays(-1), "4");
        var unassignedClient = NewClient(institution, null, "ACTIVE", now.AddDays(-1), "5");
        db.Clients.AddRange(clientOne, clientTwo, otherBranchClient, otherInstitutionClient, unassignedClient);

        db.SavingsAccounts.AddRange(
            new SavingsAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                ClientId = clientOne.Id,
                ProductId = Guid.NewGuid(),
                AccountNumber = "SAV-1",
                BalanceMinorUnits = 150_000,
            },
            new SavingsAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                ClientId = otherBranchClient.Id,
                ProductId = Guid.NewGuid(),
                AccountNumber = "SAV-OUT-OF-SCOPE",
                BalanceMinorUnits = 999_999,
            });
        db.ShareAccounts.AddRange(
            new ShareAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                ClientId = clientTwo.Id,
                AccountNumber = "SHR-1",
                TotalPaidMinorUnits = 75_000,
            },
            new ShareAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                ClientId = otherBranchClient.Id,
                AccountNumber = "SHR-OUT-OF-SCOPE",
                TotalPaidMinorUnits = 888_888,
            });

        db.Loans.AddRange(
            NewLoan(institution, branch, clientOne.Id, "Emergency", 100_000, now.AddDays(-10)),
            NewLoan(institution, branch, clientTwo.Id, "Business", 250_000, null),
            NewLoan(institution, otherBranchClient.BranchId!.Value, otherBranchClient.Id, "Emergency", 999_999, now.AddDays(-9)),
            NewLoan(otherInstitutionClient.InstitutionId, branch, otherInstitutionClient.Id, "Emergency", 888_888, now.AddDays(-8)));

        db.LoanAccounts.AddRange(
            new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                AccountNumber = "ACC-1",
                ClientId = clientOne.Id,
                ProductName = "Emergency",
                Balance = 123456.78m,
                OverdueDays = 5,
            },
            new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                AccountNumber = "ACC-2",
                ClientId = otherBranchClient.Id,
                ProductName = "Emergency",
                Balance = 999999.99m,
                OverdueDays = 12,
                Status = "Defaulted",
            },
            new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                AccountNumber = "ACC-3",
                ClientId = clientOne.Id,
                ProductName = "Emergency",
                Balance = -200m,
                OverdueDays = 3,
            },
            new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                AccountNumber = "ACC-4",
                ClientId = clientTwo.Id,
                ProductName = "Business",
                Balance = 25.555m,
                OverdueDays = 0,
            });

        db.LoanApplications.AddRange(
            NewApplication(institution, clientOne.Id, "Review"),
            NewApplication(institution, clientTwo.Id, "Approved"),
            NewApplication(institution, otherBranchClient.Id, "Review"),
            NewApplication(institution, unassignedClient.Id, "Review"),
            NewApplication(otherInstitutionClient.InstitutionId, clientOne.Id, "Review"));
        await db.SaveChangesAsync();

        var report = await new DashboardReports(db, new RoleGrantReader(db))
            .ReadAsync(userId, CancellationToken.None);

        Assert.NotNull(report);
        AssertMetric(report, "totalMembers", "2", "count");
        AssertMetric(report, "activeMembers", "1", "count");
        AssertMetric(report, "newMembersThisMonth", "1", "count");
        AssertMetric(report, "membersWithActiveLoans", "2", "count");
        Assert.Equal("unavailable", report.Metrics["clientsWithOverdueLoanAccounts"].State);
        Assert.False(string.IsNullOrWhiteSpace(report.Metrics["clientsWithOverdueLoanAccounts"].Reason));
        AssertMetric(report, "outstandingLoanPrincipal", "12348234", "minor-units");
        Assert.Equal("unavailable", report.Metrics["principalInArrears"].State);
        Assert.False(string.IsNullOrWhiteSpace(report.Metrics["principalInArrears"].Reason));
        AssertMetric(report, "loansDisbursed", "1", "count");
        AssertMetric(report, "amountDisbursedMinor", "100000", "minor-units");
        AssertMetric(report, "loanApplicationsRecorded", "2", "count");

        Assert.Equal(12, report.Charts["memberGrowth"].Labels.Count);
        Assert.Equal("line", report.Charts["memberGrowth"].Kind);
        Assert.Equal(6, report.Charts["loanDisbursementTrends"].Labels.Count);
        Assert.Equal("line", report.Charts["loanDisbursementTrends"].Kind);
        Assert.Equal("ready", report.Charts["loanDisbursementTrends"].State);
        Assert.Equal("donut", report.Charts["memberActivity"].Kind);
        Assert.Equal("donut", report.Charts["loanParticipation"].Kind);
        AssertChart(report, "memberActivity", ["Active", "Inactive"], ["1", "1"]);
        AssertChart(report, "loanParticipation", ["With active loans", "Without active loans"], ["2", "0"]);
        var portfolioChart = report.Charts["totalSavingsSharesLoans"];
        Assert.Equal("ready", portfolioChart.State);
        Assert.Equal(["Savings balance", "Share capital paid", "Outstanding loan principal"], portfolioChart.Labels);
        Assert.Equal("minor-units", Assert.Single(portfolioChart.Series).Format);
        Assert.Equal(["150000", "75000", "12348234"], portfolioChart.Series[0].Values);

        foreach (var key in new[] { "riskSnapshotParBuckets", "portfolioAtRisk" })
        {
            Assert.Equal("unavailable", report.Charts[key].State);
            Assert.False(string.IsNullOrWhiteSpace(report.Charts[key].Reason));
            Assert.Equal("Not available", report.Charts[key].EmptyMessage);
        }
        Assert.Equal("empty", report.Charts["defaultsByLoanProduct"].State);
        Assert.Equal("0", report.Tables["loanProductInsights"].Rows[^1][2]);
    }

    [Fact]
    public async Task Empty_scope_reports_zero_and_unavailable_definitions_without_guessing()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        db.Users.Add(new StaffUser
        {
            Id = userId,
            InstitutionId = institution,
            NormalizedUserName = "EMPTY",
        });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institution,
            InstitutionWide = true,
            Permission = "dashboard.members.view",
        });
        await db.SaveChangesAsync();
        var reporting = new DashboardReports(db, new RoleGrantReader(db));

        var report = await reporting.ReadAsync(userId, CancellationToken.None);

        Assert.NotNull(report);
        Assert.All(report.Metrics.Values, metric =>
        {
            Assert.Equal("ready", metric.State);
            Assert.Equal("0", metric.Value);
        });
        AssertMetric(report, "outstandingLoanPrincipal", "0", "minor-units");
        AssertMetric(report, "principalInArrears", "0", "minor-units");
        Assert.Equal(12, report.Charts["memberGrowth"].Labels.Count);
        Assert.All(report.Charts["memberGrowth"].Series[0].Values, value => Assert.Equal("0", value));
        Assert.Equal("line", report.Charts["loanDisbursementTrends"].Kind);
        Assert.Equal("ready", report.Charts["loanDisbursementTrends"].State);
        Assert.Equal(6, report.Charts["loanDisbursementTrends"].Labels.Count);
        Assert.Equal(["0", "0", "0", "0", "0", "0"], report.Charts["loanDisbursementTrends"].Series[0].Values);
        Assert.Equal("minor-units", report.Charts["loanDisbursementTrends"].Series[0].Format);
        Assert.Equal(["0", "0", "0", "0", "0", "0"], report.Charts["loanDisbursementTrends"].Series[1].Values);
        Assert.Equal("count", report.Charts["loanDisbursementTrends"].Series[1].Format);
        Assert.Equal("empty", report.Charts["memberActivity"].State);
        Assert.Null(report.Charts["memberActivity"].Reason);
        Assert.Equal("ready", report.Charts["fundsInVsFundsOut"].State);
        Assert.All(report.Charts["fundsInVsFundsOut"].Series, series =>
        {
            Assert.Equal(6, series.Values.Count);
            Assert.All(series.Values, value => Assert.Equal("0", value));
        });
        Assert.Equal("empty", report.Charts["defaultsByLoanProduct"].State);
        Assert.Null(await reporting.ReadAsync(Guid.NewGuid(), CancellationToken.None));
    }

    [Fact]
    public async Task Loan_par_and_transaction_charts_use_schedules_and_posted_loan_events()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        var asOf = LoanDelinquencyService.EastAfricaToday(now);
        var overdueClient = NewClient(institution, branch, "ACTIVE", now.AddYears(-1), "overdue");
        var currentClient = NewClient(institution, branch, "ACTIVE", now.AddYears(-1), "current");
        var overdueLoanId = Guid.NewGuid();
        var currentLoanId = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "PAR" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institution,
            BranchId = branch,
            Permission = "dashboard.members.view",
        });
        db.Clients.AddRange(overdueClient, currentClient);
        db.LoanAccounts.AddRange(
            new LoanAccount
            {
                Id = overdueLoanId,
                InstitutionId = institution,
                BranchId = branch,
                ClientId = overdueClient.Id,
                AccountNumber = "PAR-OVERDUE",
                ProductName = "Business",
                Status = "ACTIVE",
                Balance = 400m,
                DisbursedPrincipalMinorUnits = 50_000,
            },
            new LoanAccount
            {
                Id = currentLoanId,
                InstitutionId = institution,
                BranchId = branch,
                ClientId = currentClient.Id,
                AccountNumber = "PAR-CURRENT",
                ProductName = "Business",
                Status = "ACTIVE",
                Balance = 200m,
                DisbursedPrincipalMinorUnits = 20_000,
            });
        db.LoanScheduleInstallments.AddRange(
            new LoanScheduleInstallment
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                LoanAccountId = overdueLoanId,
                Sequence = 1,
                DueDate = asOf.AddDays(-30),
                PrincipalDueMinorUnits = 50_000,
                PrincipalPaidMinorUnits = 10_000,
                InterestDueMinorUnits = 1_000,
                InterestPaidMinorUnits = 500,
            },
            new LoanScheduleInstallment
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                LoanAccountId = currentLoanId,
                Sequence = 1,
                DueDate = asOf.AddDays(1),
                PrincipalDueMinorUnits = 20_000,
            });
        var priorMonth = asOf.AddDays(1 - asOf.Day).AddMonths(-1).AddDays(1);
        db.FinancialTransactions.AddRange(
            new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = branch,
                LoanAccountId = overdueLoanId,
                LoanOperation = "DISBURSEMENT",
                Status = TransactionStatus.Posted,
                PostedAt = now,
                ValueDate = priorMonth,
                AmountMinorUnits = 50_000,
                LoanPrincipalMinorUnits = 50_000,
            },
            new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = branch,
                LoanAccountId = overdueLoanId,
                LoanOperation = "REPAYMENT",
                Status = TransactionStatus.Posted,
                PostedAt = now,
                ValueDate = priorMonth,
                AmountMinorUnits = 6_000,
                LoanPrincipalMinorUnits = 5_000,
            },
            new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = branch,
                LoanAccountId = overdueLoanId,
                LoanOperation = "REPAYMENT",
                Status = TransactionStatus.PendingApproval,
                ValueDate = priorMonth,
                AmountMinorUnits = 90_000,
                LoanPrincipalMinorUnits = 90_000,
            });
        await db.SaveChangesAsync();

        var report = await new DashboardReports(db, new RoleGrantReader(db)).ReadAsync(userId, CancellationToken.None);

        Assert.NotNull(report);
        var par = report.Tables["loanParSummary"];
        Assert.Equal("ready", par.State);
        Assert.Equal(["1-30 days", "1", "1", "400.00", "66.67", "405.00"], par.Rows[1]);
        Assert.Equal(["Current", "1", "1", "200.00", "33.33", "0.00"], par.Rows[0]);
        Assert.Equal(["Total", "2", "2", "600.00", "100.00", "405.00"], par.Rows[^1]);
        Assert.Equal("ready", report.Charts["riskSnapshotParBuckets"].State);
        Assert.Equal("bar", report.Charts["riskSnapshotParBuckets"].Kind);
        Assert.Equal(12, report.Charts["loanTransactionsAmount"].Labels.Count);
        Assert.Equal(50_000, report.Charts["loanTransactionsAmount"].Series[0].Values.Sum(long.Parse));
        Assert.Equal(6_000, report.Charts["loanTransactionsAmount"].Series[1].Values.Sum(long.Parse));
    }

    [Fact]
    public async Task Loan_loss_ratio_table_uses_posted_events_and_checks_complete_history()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var client = NewClient(institution, branch, "ACTIVE", DateTimeOffset.UtcNow, "loss-ratio");
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "LOSSRATIO" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institution,
            BranchId = branch,
            Permission = "dashboard.members.view",
        });
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branch,
            ClientId = client.Id,
            AccountNumber = "LOSS-1",
            ProductName = "Business",
            Status = "WRITTEN_OFF",
            Balance = 0m,
            DisbursedPrincipalMinorUnits = 1_000,
            RepaidPrincipalMinorUnits = 100,
            WrittenOffPrincipalMinorUnits = 900,
            RecoveredAfterWriteOffMinorUnits = 100,
        };
        db.Clients.Add(client);
        db.LoanAccounts.Add(loan);
        var eventRows = new[]
        {
            ("DISBURSEMENT", 1_000L, new DateOnly(2026, 1, 1)),
            ("REPAYMENT", 100L, new DateOnly(2026, 1, 2)),
            ("WRITE_OFF", 900L, new DateOnly(2026, 1, 3)),
            ("RECOVERY", 100L, new DateOnly(2026, 1, 4)),
        };
        foreach (var (operation, principal, valueDate) in eventRows)
        {
            db.FinancialTransactions.Add(new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = branch,
                LoanAccountId = loan.Id,
                LoanOperation = operation,
                LoanPrincipalMinorUnits = principal,
                AmountMinorUnits = principal,
                Type = operation,
                Category = "Loan",
                Status = TransactionStatus.Posted,
                Number = $"{operation}-{Guid.NewGuid():N}"[..18],
                ValueDate = valueDate,
                Currency = "TZS",
                SourceReference = Guid.NewGuid().ToString(),
                IdempotencyKey = Guid.NewGuid().ToString(),
                RequestFingerprint = "test",
                MakerUserId = userId,
                CheckerUserId = Guid.NewGuid(),
                PostedAt = DateTimeOffset.UtcNow,
            });
        }
        await db.SaveChangesAsync();

        var report = await new DashboardReports(db, new RoleGrantReader(db)).ReadAsync(
            userId, CancellationToken.None,
            startDate: new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero),
            endDate: new DateTimeOffset(2026, 1, 5, 0, 0, 0, TimeSpan.Zero));

        Assert.NotNull(report);
        var ratios = report.Tables["loanLossRatios"];
        Assert.Equal("ready", ratios.State);
        Assert.Equal("189.47", ratios.Rows[0][1]);
        Assert.Equal("11.11", ratios.Rows[1][1]);
        Assert.Equal("168.42", ratios.Rows[2][1]);
    }

    [Fact]
    public async Task Monthly_charts_aggregate_only_scoped_clients_and_loans()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var previousMonth = new DateTimeOffset(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1, 0, 0, 0, TimeSpan.Zero).AddMonths(-1).AddDays(1);
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "CHARTS" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institution,
            BranchId = branch,
            Permission = "dashboard.members.view",
        });
        var included = NewClient(institution, branch, "ACTIVE", previousMonth, "included");
        var excluded = NewClient(institution, Guid.NewGuid(), "ACTIVE", previousMonth, "excluded");
        db.Clients.AddRange(included, excluded);
        db.Loans.AddRange(
            NewLoan(institution, branch, included.Id, "A", 125, previousMonth),
            NewLoan(institution, branch, included.Id, "A", 275, previousMonth),
            NewLoan(institution, branch, excluded.Id, "A", 900, previousMonth));
        await db.SaveChangesAsync();

        var report = await new DashboardReports(db, new RoleGrantReader(db)).ReadAsync(userId, CancellationToken.None);

        Assert.NotNull(report);
        var growth = report.Charts["memberGrowth"];
        Assert.Equal("1", growth.Series[0].Values[^2]);
        Assert.Equal("1", growth.Series[1].Values[^2]);
        var disbursements = report.Charts["loanDisbursementTrends"];
        Assert.Equal("400", disbursements.Series[0].Values[^2]);
        Assert.Equal("minor-units", disbursements.Series[0].Format);
        Assert.Equal("2", disbursements.Series[1].Values[^2]);
        Assert.Equal("count", disbursements.Series[1].Format);
        AssertMetric(report, "membersWithActiveLoans", "1", "count");
    }

    [Fact]
    public async Task Funds_in_vs_out_uses_posted_cash_journal_lines_and_nets_posted_reversals()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var cashAccount = new CashBankAccount { Id = Guid.NewGuid(), InstitutionId = institution, Name = "Till", Type = "Cash" };
        var cashLedger = new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, BankCashAccountId = cashAccount.Id, Name = "Till", Code = "CASH" };
        var otherLedger = new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, Name = "Savings Control", Code = "SAV" };
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var now = DateTimeOffset.UtcNow;

        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "CASHFLOW" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institution,
            BranchId = branch,
            Permission = "dashboard.members.view",
        });
        db.CashBankAccounts.Add(cashAccount);
        db.CoaLedgers.AddRange(cashLedger, otherLedger);

        var deposit = NewCashTransaction(institution, branch, "POSTED", today, now);
        var withdrawal = NewCashTransaction(institution, branch, "POSTED", today, now);
        var pending = NewCashTransaction(institution, branch, TransactionStatus.PendingApproval, today, null);
        var reversedOriginal = NewCashTransaction(institution, branch, TransactionStatus.Reversed, today, now);
        var postedReversal = NewCashTransaction(institution, branch, TransactionStatus.Posted, today, now);
        reversedOriginal.ReversedById = postedReversal.Id;
        postedReversal.ReversalOfId = reversedOriginal.Id;
        db.FinancialTransactions.AddRange(deposit, withdrawal, pending, reversedOriginal, postedReversal);

        void AddJournal(FinancialTransaction transaction, long cashDebit, long cashCredit)
        {
            var journalId = Guid.NewGuid();
            db.JournalEntries.Add(new JournalEntry
            {
                Id = journalId,
                InstitutionId = institution,
                TransactionId = transaction.Id,
                Number = $"J-{Guid.NewGuid():N}"[..10],
                ValueDate = today,
                PostingDate = today,
                Currency = "TZS",
            });
            db.JournalLines.AddRange(
                new JournalLine
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institution,
                    JournalEntryId = journalId,
                    LedgerId = cashLedger.Id,
                    DebitMinorUnits = cashDebit,
                    CreditMinorUnits = cashCredit,
                },
                new JournalLine
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institution,
                    JournalEntryId = journalId,
                    LedgerId = otherLedger.Id,
                    DebitMinorUnits = cashCredit,
                    CreditMinorUnits = cashDebit,
                });
        }

        AddJournal(deposit, 10_000, 0);
        AddJournal(withdrawal, 0, 3_000);
        AddJournal(pending, 8_000, 0);
        AddJournal(reversedOriginal, 5_000, 0);
        AddJournal(postedReversal, 0, 5_000);
        await db.SaveChangesAsync();

        var report = await new DashboardReports(db, new RoleGrantReader(db)).ReadAsync(userId, CancellationToken.None);

        Assert.NotNull(report);
        var chart = report.Charts["fundsInVsFundsOut"];
        Assert.Equal("ready", chart.State);
        Assert.Equal(6, chart.Labels.Count);
        Assert.Equal("Funds In", chart.Series[0].Label);
        Assert.Equal("minor-units", chart.Series[0].Format);
        Assert.Equal("10000", chart.Series[0].Values[^1]);
        Assert.Equal("Funds Out", chart.Series[1].Label);
        Assert.Equal("minor-units", chart.Series[1].Format);
        Assert.Equal("3000", chart.Series[1].Values[^1]);
    }

    private static FinancialTransaction NewCashTransaction(
        Guid institution, Guid branch, string status, DateOnly transactionDate, DateTimeOffset? postedAt) =>
        new()
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branch,
            Number = $"T-{Guid.NewGuid():N}"[..10],
            Type = "Cash Deposit",
            Category = "Client Transaction",
            Status = status,
            AmountMinorUnits = 1,
            Currency = "TZS",
            ValueDate = transactionDate,
            SourceReference = Guid.NewGuid().ToString(),
            IdempotencyKey = Guid.NewGuid().ToString(),
            RequestFingerprint = "test",
            MakerUserId = Guid.NewGuid(),
            PostedAt = postedAt,
        };

    [Fact]
    public async Task Loan_default_insights_count_default_statuses_and_more_than_90_dpd_by_product()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var userId = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "DEFAULTS" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = roleId,
            InstitutionId = institution,
            BranchId = branch,
            Permission = "dashboard.members.view",
        });
        var client = NewClient(institution, branch, "ACTIVE", DateTimeOffset.UtcNow.AddDays(-10), "defaults");
        db.Clients.Add(client);
        db.LoanAccounts.AddRange(
            NewLoanAccount(institution, client.Id, "D-1", "Business", "Disbursed", 91, 6),
            NewLoanAccount(institution, client.Id, "D-2", "Business", "Defaulted", 91, 8),
            NewLoanAccount(institution, client.Id, "D-3", "Business", "Active", 0, 4),
            NewLoanAccount(institution, client.Id, "D-8", "Business", "Defaulted", 0, 10),
            NewLoanAccount(institution, client.Id, "D-4", "Emergency", "Written Off", 0, 3),
            NewLoanAccount(institution, client.Id, "D-5", "Emergency", "Active", 90, 4),
            NewLoanAccount(institution, client.Id, "D-6", "Staff", "NPL", 0, 5),
            NewLoanAccount(institution, client.Id, "D-7", "Unknown", "Active", 0, 0));
        await db.SaveChangesAsync();

        var report = await new DashboardReports(db, new RoleGrantReader(db)).ReadAsync(userId, CancellationToken.None);

        Assert.NotNull(report);
        Assert.Equal(["Business", "Emergency", "Staff"], report.Charts["defaultsByLoanProduct"].Labels);
        Assert.Equal(["3", "1", "1"], Assert.Single(report.Charts["defaultsByLoanProduct"].Series).Values);
        Assert.Equal(["Business", "4", "3", "7.00"], report.Tables["loanProductInsights"].Rows[0]);
        Assert.Equal(["Emergency", "2", "1", "3.50"], report.Tables["loanProductInsights"].Rows[1]);
        Assert.Equal(["Staff", "1", "1", "5.00"], report.Tables["loanProductInsights"].Rows[2]);
        Assert.Equal(["Total", "8", "5", "—"], report.Tables["loanProductInsights"].Rows[4]);
    }

    private static Client NewClient(
        Guid institution, Guid? branch, string status, DateTimeOffset joinedAt, string reference) =>
        new()
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branch,
            Status = status,
            JoinedAt = joinedAt,
            ReferenceNo = reference,
            FullName = $"Client {reference}",
        };

    private static Loan NewLoan(
        Guid institution, Guid? branch, Guid clientId, string product, long principal, DateTimeOffset? disbursedAt) =>
        new()
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branch,
            ClientId = clientId,
            Product = product,
            Status = "ACTIVE",
            PrincipalAmountMinor = principal,
            DisbursedAt = disbursedAt,
        };

    private static LoanAccount NewLoanAccount(
        Guid institution, Guid clientId, string number, string product, string status, int overdueDays, int tenure) =>
        new()
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            ClientId = clientId,
            AccountNumber = number,
            ProductName = product,
            Status = status,
            OverdueDays = overdueDays,
            Tenure = tenure,
        };

    private static LoanApplication NewApplication(Guid institution, Guid clientId, string stage) =>
        new()
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            ClientId = clientId,
            Stage = stage,
            ProductName = "Emergency",
            MemberName = "Client",
            TenurePeriod = "Months",
        };

    private static void AssertMetric(
        DashboardReport report, string key, string value, string format)
    {
        var metric = report.Metrics[key];
        Assert.Equal("ready", metric.State);
        Assert.Equal(value, metric.Value);
        Assert.Equal(format, metric.Format);
    }

    private static void AssertChart(
        DashboardReport report, string key, string[] labels, string[] values)
    {
        var chart = report.Charts[key];
        Assert.Equal("ready", chart.State);
        Assert.Equal(labels, chart.Labels);
        var series = Assert.Single(chart.Series);
        Assert.Equal(values, series.Values);
    }
}

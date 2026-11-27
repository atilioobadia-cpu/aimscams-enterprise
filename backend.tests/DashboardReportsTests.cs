using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Reporting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class DashboardReportsTests
{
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

        var clientOne = NewClient(institution, branch, "ACTIVE", now.AddDays(-5), "1");
        var clientTwo = NewClient(institution, branch, "INACTIVE", now.AddMonths(-2), "2");
        var otherBranchClient = NewClient(institution, Guid.NewGuid(), "ACTIVE", now.AddDays(-1), "3");
        var otherInstitutionClient = NewClient(Guid.NewGuid(), branch, "ACTIVE", now.AddDays(-1), "4");
        var unassignedClient = NewClient(institution, null, "ACTIVE", now.AddDays(-1), "5");
        db.Clients.AddRange(clientOne, clientTwo, otherBranchClient, otherInstitutionClient, unassignedClient);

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
        AssertMetric(report, "clientsWithOverdueLoanAccounts", "1", "count");
        AssertMetric(report, "outstandingLoanPrincipal", "12348234", "minor-units");
        AssertMetric(report, "principalInArrears", "12345678", "minor-units");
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
        foreach (var key in new[] { "fundsInVsFundsOut", "totalSavingsSharesLoans", "riskSnapshotParBuckets", "defaultsByLoanProduct", "portfolioAtRisk" })
        {
            Assert.Equal("unavailable", report.Charts[key].State);
            Assert.False(string.IsNullOrWhiteSpace(report.Charts[key].Reason));
            Assert.Equal("Not available", report.Charts[key].EmptyMessage);
        }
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
        Assert.Equal("empty", report.Charts["loanDisbursementTrends"].State);
        Assert.Equal("empty", report.Charts["memberActivity"].State);
        Assert.Null(report.Charts["memberActivity"].Reason);
        Assert.Equal("unavailable", report.Charts["fundsInVsFundsOut"].State);
        Assert.Equal("Not available", report.Charts["fundsInVsFundsOut"].EmptyMessage);
        Assert.Null(await reporting.ReadAsync(Guid.NewGuid(), CancellationToken.None));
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

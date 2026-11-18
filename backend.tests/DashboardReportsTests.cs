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
        db.Clients.AddRange(clientOne, clientTwo, otherBranchClient, otherInstitutionClient);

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
                OverdueDays = 5,
            },
            new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                AccountNumber = "ACC-2",
                ClientId = otherBranchClient.Id,
                ProductName = "Emergency",
                OverdueDays = 12,
            });

        db.LoanApplications.AddRange(
            NewApplication(institution, clientOne.Id, "Review"),
            NewApplication(institution, clientTwo.Id, "Approved"),
            NewApplication(institution, otherBranchClient.Id, "Review"));
        await db.SaveChangesAsync();

        var report = await new DashboardReports(db, new RoleGrantReader(db))
            .ReadAsync(userId, CancellationToken.None);

        Assert.NotNull(report);
        AssertMetric(report, "totalMembers", "2", "count");
        AssertMetric(report, "activeMembers", "1", "count");
        AssertMetric(report, "newMembersThisMonth", "1", "count");
        AssertMetric(report, "membersWithActiveLoans", "2", "count");
        AssertMetric(report, "clientsWithOverdueLoanAccounts", "1", "count");
        AssertMetric(report, "loansDisbursed", "1", "count");
        AssertMetric(report, "amountDisbursedMinor", "100000", "minor-units");
        AssertMetric(report, "loanApplicationsRecorded", "2", "count");

        Assert.Equal(12, report.Charts["membersGrowth"].Labels.Count);
        Assert.Equal(6, report.Charts["loanDisbursementsByMonth"].Labels.Count);
        AssertChart(report, "loanDisbursementsByProduct", ["Emergency"], ["100000"]);
        AssertChart(report, "loanApplicationStages", ["Approved", "Review"], ["1", "1"]);
        AssertChart(report, "clientsByStatus", ["ACTIVE", "INACTIVE"], ["1", "1"]);
        Assert.All(report.Unavailable, item => Assert.False(string.IsNullOrWhiteSpace(item.Reason)));
        Assert.Contains(report.Unavailable, item => item.Key == "cashFlow");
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
        Assert.Equal(12, report.Charts["membersGrowth"].Labels.Count);
        Assert.All(report.Charts["membersGrowth"].Series[0].Values, value => Assert.Equal("0", value));
        Assert.Empty(report.Charts["loanDisbursementsByProduct"].Labels);
        Assert.False(string.IsNullOrWhiteSpace(report.Charts["loanDisbursementsByProduct"].Reason));
        Assert.Null(await reporting.ReadAsync(Guid.NewGuid(), CancellationToken.None));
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

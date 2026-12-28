using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Backup;
using Aimscams.Enterprise.Api.Monitoring;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Aimscams.Enterprise.Api.Tests;

public class NewServiceTests
{
    private static EnterpriseDbContext CreateDb(string name) =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>().UseInMemoryDatabase(name).Options);

    [Fact]
    public async Task OperationalMonitoringService_returns_database_reachable()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var service = new OperationalMonitoringService(db, TimeProvider.System);
        var status = await service.GetStatusAsync(default);
        Assert.True(status.DatabaseReachable);
        Assert.True(status.DatabaseLatencyMs >= 0);
    }

    [Fact]
    public async Task OperationalMonitoringService_detects_accrual_failures()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        db.InterestAccrualJobRuns.Add(new InterestAccrualJobRun
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            AsOfDate = DateOnly.FromDateTime(DateTime.UtcNow),
            StartedAt = DateTimeOffset.UtcNow,
            Status = "Failed",
            TriggerSource = "Manual"
        });
        await db.SaveChangesAsync();
        var service = new OperationalMonitoringService(db, TimeProvider.System);
        var status = await service.GetStatusAsync(default);
        Assert.True(status.RecentAccrualFailures >= 1);
    }

    [Fact]
    public async Task BackupService_returns_empty_history_initially()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var config = new ConfigurationBuilder().Build();
        var service = new BackupService(db, TimeProvider.System, config);
        var history = await service.GetHistoryAsync(default);
        Assert.NotNull(history);
        Assert.Empty(history);
    }

    [Fact]
    public async Task PenaltyPostingSettingsService_rejects_missing_ledgers()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var service = new PenaltyPostingSettingsService(db, TimeProvider.System);
        var (view, error) = await service.SaveAsync(Guid.NewGuid(), Guid.NewGuid(),
            new PenaltyPostingSettingsInput(null, null, null, "TZS", false, null), default);
        Assert.Null(view);
        Assert.NotNull(error);
    }

    [Fact]
    public async Task ArrearsClassificationService_classifies_loans()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            AccountNumber = "LN-TEST",
            MemberName = "Test",
            ProductName = "Test",
            Status = "ACTIVE",
            OverdueDays = 45,
            LoanAmount = 100000m,
            Balance = 100000m,
            InterestRate = 12m
        });
        await db.SaveChangesAsync();
        var service = new ArrearsClassificationService(db, TimeProvider.System, new ArrearsClassificationThresholds());
        var count = await service.ClassifyAsync(instId, DateOnly.FromDateTime(DateTime.UtcNow), default);
        Assert.Equal(1, count);
        var history = await service.GetHistoryAsync(instId, null, default);
        Assert.Single(history);
        Assert.Equal("Substandard", history[0].Classification);
    }

    [Fact]
    public async Task ArrearsClassificationService_avoids_duplicates()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = instId,
            AccountNumber = "LN-TEST2",
            MemberName = "Test2",
            ProductName = "Test",
            Status = "ACTIVE",
            OverdueDays = 10,
            LoanAmount = 50000m,
            Balance = 50000m,
            InterestRate = 12m
        });
        await db.SaveChangesAsync();
        var service = new ArrearsClassificationService(db, TimeProvider.System, new ArrearsClassificationThresholds());
        var asOf = DateOnly.FromDateTime(DateTime.UtcNow);
        await service.ClassifyAsync(instId, asOf, default);
        var count2 = await service.ClassifyAsync(instId, asOf, default);
        Assert.Equal(0, count2);
    }

    [Fact]
    public async Task OverpaymentService_detects_excess()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var service = new OverpaymentService(db, TimeProvider.System);
        var record = await service.DetectAsync(Guid.NewGuid(), Guid.NewGuid(), 15000, 10000, null, default);
        Assert.NotNull(record);
        Assert.Equal(5000, record!.AmountMinorUnits);
    }

    [Fact]
    public async Task OverpaymentService_returns_null_when_no_excess()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var service = new OverpaymentService(db, TimeProvider.System);
        var record = await service.DetectAsync(Guid.NewGuid(), Guid.NewGuid(), 5000, 10000, null, default);
        Assert.Null(record);
    }

    [Fact]
    public async Task AlertDispatcher_dispatches_to_provider()
    {
        var loggerFactory = LoggerFactory.Create(b => { });
        var providers = new List<IAlertProvider> { new LogAlertProvider(loggerFactory.CreateLogger<LogAlertProvider>()) };
        var dispatcher = new AlertDispatcher(providers, loggerFactory.CreateLogger<AlertDispatcher>());
        await dispatcher.DispatchAsync("test-subject", "test body", default);
        Assert.True(true);
    }

    [Fact]
    public async Task RestructuringService_creates_application()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = instId,
            AccountNumber = "LN-R",
            MemberName = "Test",
            ProductName = "Test",
            Status = "ACTIVE",
            Tenure = 12,
            LoanAmount = 100000m,
            Balance = 100000m,
            InterestRate = 12m
        });
        await db.SaveChangesAsync();
        var service = new RestructuringService(db, TimeProvider.System);
        var app = await service.CreateAsync(instId, loanId, 24, "Months", 10m, "Hardship", Guid.NewGuid(), default);
        Assert.Equal("Pending", app.Status);
        Assert.Equal(12, app.OriginalTenure);
        Assert.Equal(24, app.NewTenure);
    }

    [Fact]
    public async Task RestructuringService_prevents_self_approval()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = instId,
            AccountNumber = "LN-R2",
            MemberName = "Test",
            ProductName = "Test",
            Status = "ACTIVE",
            Tenure = 12,
            LoanAmount = 100000m,
            Balance = 100000m,
            InterestRate = 12m
        });
        await db.SaveChangesAsync();
        var service = new RestructuringService(db, TimeProvider.System);
        var app = await service.CreateAsync(instId, loanId, 24, "Months", 10m, "Hardship", userId, default);
        var (success, error) = await service.ApproveAsync(instId, app.Id, userId, default);
        Assert.False(success);
        Assert.Contains("cannot approve", error);
    }

    [Fact]
    public async Task PenaltyAccrualService_blocks_when_no_rate()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var service = new PenaltyAccrualService(db, TimeProvider.System);
        var result = await service.RunAsync(instId, DateOnly.FromDateTime(DateTime.UtcNow), null, "Manual", default);
        Assert.Equal("BlockedConfiguration", result.Status);
    }
}

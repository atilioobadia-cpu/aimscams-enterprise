using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Backup;
using Aimscams.Enterprise.Api.Monitoring;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Aimscams.Enterprise.Api.Tests;

public class AdditionalServiceTests
{
    private static EnterpriseDbContext CreateDb(string name) =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>().UseInMemoryDatabase(name).Options);

    [Fact]
    public async Task BackupService_records_failed_run_on_error()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Backup:PgDumpPath"] = "/nonexistent/pg_dump",
                ["Backup:Directory"] = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString())
            }).Build();
        var service = new BackupService(db, TimeProvider.System, config);
        var record = await service.RunAsync(Guid.NewGuid(), "Manual", default);
        Assert.Equal("Failed", record.Status);
        Assert.NotNull(record.Error);
        Assert.NotNull(record.CompletedAt);
        var history = await service.GetHistoryAsync(default);
        Assert.Single(history);
        Assert.Equal("Failed", history[0].Status);
    }

    [Fact]
    public async Task PenaltyAccrualService_blocks_on_disabled_config()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        db.Set<PenaltyPostingSettings>().Add(new PenaltyPostingSettings
        {
            InstitutionId = instId,
            DebitLedgerId = Guid.NewGuid(),
            CreditLedgerId = Guid.NewGuid(),
            SystemActorUserId = Guid.NewGuid(),
            Currency = "TZS",
            Enabled = false,
            UpdatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
        var service = new PenaltyAccrualService(db, TimeProvider.System);
        var result = await service.RunAsync(instId, DateOnly.FromDateTime(DateTime.UtcNow), null, "Manual", default);
        Assert.Equal("BlockedConfiguration", result.Status);
    }

    [Fact]
    public async Task PenaltyAccrualService_blocks_on_missing_config()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var service = new PenaltyAccrualService(db, TimeProvider.System);
        var result = await service.RunAsync(Guid.NewGuid(), DateOnly.FromDateTime(DateTime.UtcNow), null, "Manual", default);
        Assert.Equal("BlockedConfiguration", result.Status);
        Assert.Contains("not configured", result.Error);
    }

    [Fact]
    public async Task ArrearsClassificationService_classifies_all_categories()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var overdueDays = new[] { 0, 15, 45, 120, 200 };
        foreach (var days in overdueDays)
        {
            db.LoanAccounts.Add(new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = instId,
                AccountNumber = $"LN-{days}",
                MemberName = "Test",
                ProductName = "Test",
                Status = "ACTIVE",
                OverdueDays = days,
                LoanAmount = 100000m,
                Balance = 100000m,
                InterestRate = 12m
            });
        }
        await db.SaveChangesAsync();
        var service = new ArrearsClassificationService(db, TimeProvider.System, new ArrearsClassificationThresholds());
        var count = await service.ClassifyAsync(instId, DateOnly.FromDateTime(DateTime.UtcNow), default);
        Assert.Equal(5, count);
        var history = await service.GetHistoryAsync(instId, null, default);
        Assert.Equal(5, history.Count);
        Assert.Contains(history, h => h.Classification == "Current");
        Assert.Contains(history, h => h.Classification == "Watch");
        Assert.Contains(history, h => h.Classification == "Substandard");
        Assert.Contains(history, h => h.Classification == "Doubtful");
        Assert.Contains(history, h => h.Classification == "Loss");
    }

    [Fact]
    public async Task RestructuringService_gets_pending_and_history()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = instId,
            AccountNumber = "LN-R3",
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
        await service.CreateAsync(instId, loanId, 24, "Months", 10m, "Hardship", Guid.NewGuid(), default);
        var pending = await service.GetPendingAsync(instId, default);
        Assert.Single(pending);
        var history = await service.GetHistoryAsync(instId, default);
        Assert.Single(history);
    }

    [Fact]
    public async Task OperationalMonitoringService_detects_blocked_accrual()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        db.InterestAccrualJobRuns.Add(new InterestAccrualJobRun
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            AsOfDate = DateOnly.FromDateTime(DateTime.UtcNow),
            StartedAt = DateTimeOffset.UtcNow,
            Status = "BlockedConfiguration",
            TriggerSource = "Manual"
        });
        await db.SaveChangesAsync();
        var service = new OperationalMonitoringService(db, TimeProvider.System);
        var status = await service.GetStatusAsync(default);
        Assert.True(status.RecentAccrualBlocked >= 1);
    }

    [Fact]
    public async Task MemberGroupService_update_group()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var service = new MemberGroupService(db, TimeProvider.System);
        var group = await service.CreateAsync(instId, "Original Name", "Desc", null, Guid.NewGuid(), default);
        var (success, error) = await service.UpdateAsync(instId, group.Id, "Updated Name", "New Desc", Guid.NewGuid(), default);
        Assert.True(success);
        var updated = await service.GetByIdAsync(instId, group.Id, default);
        Assert.Equal("Updated Name", updated!.Name);
    }

    [Fact]
    public async Task MemberGroupService_rejects_empty_name()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var service = new MemberGroupService(db, TimeProvider.System);
        var group = await service.CreateAsync(instId, "Test", null, null, Guid.NewGuid(), default);
        var (success, error) = await service.UpdateAsync(instId, group.Id, "", null, Guid.NewGuid(), default);
        Assert.False(success);
        Assert.NotNull(error);
    }
}

using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Backup;
using Aimscams.Enterprise.Api.Monitoring;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Aimscams.Enterprise.Api.Tests;

public class SchedulerAndReportTests
{
    private static EnterpriseDbContext CreateDb(string name) =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>().UseInMemoryDatabase(name).Options);

    [Fact]
    public void ArrearsSchedulerOptions_disabled_by_default()
    {
        var options = ArrearsClassificationSchedulerHostedService.ReadOptions(new ConfigurationBuilder().Build());
        Assert.False(options.Enabled);
    }

    [Fact]
    public void BackupSchedulerOptions_disabled_by_default()
    {
        var options = BackupSchedulerHostedService.ReadOptions(new ConfigurationBuilder().Build());
        Assert.False(options.Enabled);
    }

    [Fact]
    public void InterestAccrualSchedulerOptions_disabled_by_default()
    {
        var options = InterestAccrualSchedulerHostedService.ReadOptions(new ConfigurationBuilder().Build());
        Assert.False(options.Enabled);
    }

    [Fact]
    public async Task TrialBalanceService_filters_by_date()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var assetGroupId = Guid.NewGuid();
        var incomeGroupId = Guid.NewGuid();
        db.CoaGroups.AddRange(
            new CoaGroup { Id = assetGroupId, InstitutionId = instId, Name = "Assets", Code = "A", GroupType = "Asset", IsActive = true },
            new CoaGroup { Id = incomeGroupId, InstitutionId = instId, Name = "Income", Code = "I", GroupType = "Income", IsActive = true });
        var assetLedgerId = Guid.NewGuid();
        var incomeLedgerId = Guid.NewGuid();
        db.CoaLedgers.AddRange(
            new CoaLedger { Id = assetLedgerId, InstitutionId = instId, GroupId = assetGroupId, Code = "1000", Name = "Cash", IsActive = true },
            new CoaLedger { Id = incomeLedgerId, InstitutionId = instId, GroupId = incomeGroupId, Code = "4000", Name = "Income", IsActive = true });
        await db.SaveChangesAsync();

        var txId = Guid.NewGuid();
        var jeId = Guid.NewGuid();
        db.FinancialTransactions.Add(new FinancialTransaction
        {
            Id = txId,
            InstitutionId = instId,
            Number = "T1",
            Type = "Deposit",
            Category = "Client",
            Status = TransactionStatus.Posted,
            AmountMinorUnits = 500,
            Currency = "TZS",
            Reference = "REF",
            Narration = "N",
            ValueDate = DateOnly.FromDateTime(DateTime.UtcNow),
            SourceReference = "SRC1",
            IdempotencyKey = "IDEM1",
            RequestFingerprint = "FP",
            LinesJson = "[]",
            MakerUserId = Guid.NewGuid(),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        });
        db.JournalEntries.Add(new JournalEntry
        {
            Id = jeId,
            InstitutionId = instId,
            TransactionId = txId,
            Number = "JE1",
            PostingDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-5)),
            ValueDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-5)),
            Currency = "TZS",
            TotalDebitMinorUnits = 500,
            TotalCreditMinorUnits = 500,
            ActorUserId = Guid.NewGuid(),
            CreatedAt = DateTimeOffset.UtcNow
        });
        db.JournalLines.AddRange(
            new JournalLine { Id = Guid.NewGuid(), InstitutionId = instId, JournalEntryId = jeId, LedgerId = assetLedgerId, LedgerCode = "1000", LedgerName = "Cash", LineNo = 1, DebitMinorUnits = 500, CreditMinorUnits = 0, Component = "Cash", Memo = "M" },
            new JournalLine { Id = Guid.NewGuid(), InstitutionId = instId, JournalEntryId = jeId, LedgerId = incomeLedgerId, LedgerCode = "4000", LedgerName = "Income", LineNo = 2, DebitMinorUnits = 0, CreditMinorUnits = 500, Component = "Income", Memo = "M" });
        await db.SaveChangesAsync();

        var service = new TrialBalanceService(db);
        var report = await service.GetAsync(instId, DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1)), default);
        Assert.True(report.Balanced);
        Assert.Equal(500, report.TotalDebitMinorUnits);
        var asset = Assert.Single(report.Lines, line => line.LedgerId == assetLedgerId);
        Assert.Equal(0, asset.OpeningBalanceMinorUnits);
        Assert.Equal(500, asset.NetMinorUnits);

        var period = await service.GetAsync(instId, DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1)), null, null, default);
        var periodAsset = Assert.Single(period.Lines, line => line.LedgerId == assetLedgerId);
        Assert.Equal(500, periodAsset.OpeningBalanceMinorUnits);
        Assert.Equal(0, periodAsset.DebitMinorUnits);
        Assert.Equal(500, periodAsset.NetMinorUnits);

        var report2 = await service.GetAsync(instId, DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-10)), default);
        Assert.True(report2.Balanced);
        Assert.Equal(0, report2.TotalDebitMinorUnits);
    }

    [Fact]
    public async Task OverpaymentService_resolve_refund_updates_status()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = instId,
            AccountNumber = "LN-OV",
            MemberName = "Test",
            ProductName = "Test",
            Status = "ACTIVE",
            LoanAmount = 100000m,
            Balance = 100000m,
            InterestRate = 12m
        });
        var assetGroupId = Guid.NewGuid();
        var liabGroupId = Guid.NewGuid();
        db.CoaGroups.AddRange(
            new CoaGroup { Id = assetGroupId, InstitutionId = instId, Name = "Assets", Code = "A", GroupType = "Asset", IsActive = true },
            new CoaGroup { Id = liabGroupId, InstitutionId = instId, Name = "Liabilities", Code = "L", GroupType = "Liability", IsActive = true });
        await db.SaveChangesAsync();
        var groups = await db.CoaGroups.Where(g => g.InstitutionId == instId).ToListAsync();
        db.CoaLedgers.AddRange(
            new CoaLedger { Id = Guid.NewGuid(), InstitutionId = instId, GroupId = groups[0].Id, Code = "1002", Name = "Cash on Hand", IsActive = true },
            new CoaLedger { Id = Guid.NewGuid(), InstitutionId = instId, GroupId = groups[1].Id, Code = "2004", Name = "Overpayments", IsActive = true });
        await db.SaveChangesAsync();

        var service = new OverpaymentService(db, TimeProvider.System);
        var record = await service.DetectAsync(instId, loanId, 15000, 10000, null, default);
        Assert.NotNull(record);

        await db.SaveChangesAsync();
        var (success, error) = await service.ResolveAsync(instId, record!.Id, "Refund", Guid.NewGuid(), default);
        Assert.False(success);
        Assert.Contains("maker-checker", error, StringComparison.OrdinalIgnoreCase);
        Assert.Empty(await db.JournalEntries.ToListAsync());
    }

    [Fact]
    public async Task RestructuringService_blocks_invalid_tenure()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = instId,
            AccountNumber = "LN-RT",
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
        var ex = await Assert.ThrowsAsync<ArgumentException>(() => service.CreateAsync(instId, loanId, 0, "Months", 10m, "Test", Guid.NewGuid(), default));
        Assert.Contains("tenure", ex.Message, StringComparison.OrdinalIgnoreCase);
        var app = new RestructuringApplication { Id = Guid.NewGuid(), InstitutionId = instId, LoanAccountId = loanId, RequestedByUserId = Guid.NewGuid(), Status = "Pending", Reason = "Legacy", OriginalTenure = 12, NewTenure = 0, TenureUnit = "Months", CreatedAt = DateTimeOffset.UtcNow };
        db.RestructuringApplications.Add(app);
        await db.SaveChangesAsync();
        var (success, error) = await service.ApproveAsync(instId, app.Id, Guid.NewGuid(), default);
        Assert.False(success);
        Assert.Contains("positive", error);
    }
}

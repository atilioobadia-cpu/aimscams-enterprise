using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class ReconciliationReportingTests
{
    [Fact]
    public async Task Teller_report_uses_assigned_cash_ledger_journal_movements_and_branch_scope()
    {
        var institutionId = Guid.NewGuid();
        var allowedBranchId = Guid.NewGuid();
        var outsideBranchId = Guid.NewGuid();
        var tellerId = Guid.NewGuid();
        var cashLedgerId = Guid.NewGuid();
        var otherLedgerId = Guid.NewGuid();
        var scope = new BranchScope(institutionId, Guid.NewGuid(), false, [allowedBranchId]);
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        await using var db = new EnterpriseDbContext(options);
        db.TellerInfos.AddRange(
            new TellerInfo
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                BranchId = allowedBranchId,
                UserId = tellerId,
                GeneralLedgerId = cashLedgerId,
                TellerName = "Allowed teller",
            },
            new TellerInfo
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                BranchId = outsideBranchId,
                UserId = Guid.NewGuid(),
                GeneralLedgerId = Guid.NewGuid(),
                TellerName = "Outside teller",
            });

        AddPostedMovement(db, institutionId, allowedBranchId, tellerId, cashLedgerId, 125_500, 0);
        AddPostedMovement(db, institutionId, allowedBranchId, tellerId, cashLedgerId, 0, 25_500);
        AddPostedMovement(db, institutionId, outsideBranchId, tellerId, cashLedgerId, 900_000, 0);
        AddPostedMovement(db, institutionId, allowedBranchId, tellerId, otherLedgerId, 700_000, 0);
        await db.SaveChangesAsync();

        var result = await new TellerReconciliationService(db).GetAsync(scope, CancellationToken.None);

        var teller = Assert.Single(result.Tellers);
        Assert.Equal(125_500, teller.TotalCashInMinorUnits);
        Assert.Equal(25_500, teller.TotalCashOutMinorUnits);
        Assert.Equal(100_000, teller.NetCashMinorUnits);
        Assert.Equal(2, teller.TransactionCount);
        Assert.Equal(100_000, result.ConsolidatedNetCashMinorUnits);
    }

    [Fact]
    public async Task Inter_branch_report_only_returns_transactions_in_the_callers_branch_scope()
    {
        var institutionId = Guid.NewGuid();
        var allowedBranchId = Guid.NewGuid();
        var outsideBranchId = Guid.NewGuid();
        var scope = new BranchScope(institutionId, Guid.NewGuid(), false, [allowedBranchId]);
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        await using var db = new EnterpriseDbContext(options);
        db.Branches.AddRange(
            new Branch { Id = allowedBranchId, InstitutionId = institutionId, Name = "Allowed branch" },
            new Branch { Id = outsideBranchId, InstitutionId = institutionId, Name = "Outside branch" });
        db.FinancialTransactions.AddRange(
            new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                BranchId = allowedBranchId,
                MakerUserId = Guid.NewGuid(),
                AmountMinorUnits = 12_345,
                Status = TransactionStatus.Posted,
                PostedAt = DateTimeOffset.UtcNow,
            },
            new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                BranchId = outsideBranchId,
                MakerUserId = Guid.NewGuid(),
                AmountMinorUnits = 67_890,
                Status = TransactionStatus.Posted,
                PostedAt = DateTimeOffset.UtcNow,
            });
        await db.SaveChangesAsync();

        var result = await new InterBranchReconciliationService(db).GetAsync(scope, CancellationToken.None);

        var item = Assert.Single(result.Items);
        Assert.Equal(allowedBranchId, item.SourceBranchId);
        Assert.Equal("Allowed branch", item.SourceBranchName);
        Assert.Equal(12_345, item.AmountMinorUnits);
        Assert.Equal(12_345, result.TotalAmountMinorUnits);
    }

    private static void AddPostedMovement(
        EnterpriseDbContext db,
        Guid institutionId,
        Guid branchId,
        Guid tellerId,
        Guid ledgerId,
        long debitMinorUnits,
        long creditMinorUnits)
    {
        var transactionId = Guid.NewGuid();
        var journalEntryId = Guid.NewGuid();
        db.FinancialTransactions.Add(new FinancialTransaction
        {
            Id = transactionId,
            InstitutionId = institutionId,
            BranchId = branchId,
            MakerUserId = tellerId,
            AmountMinorUnits = Math.Max(debitMinorUnits, creditMinorUnits),
            Status = TransactionStatus.Posted,
            PostedAt = DateTimeOffset.UtcNow,
        });
        db.JournalEntries.Add(new JournalEntry
        {
            Id = journalEntryId,
            InstitutionId = institutionId,
            TransactionId = transactionId,
        });
        db.JournalLines.Add(new JournalLine
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            JournalEntryId = journalEntryId,
            LedgerId = ledgerId,
            DebitMinorUnits = debitMinorUnits,
            CreditMinorUnits = creditMinorUnits,
        });
    }
}

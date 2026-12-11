using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Backup;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class RemainingServiceTests
{
    private static EnterpriseDbContext CreateDb(string name) =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>().UseInMemoryDatabase(name).Options);

    [Fact]
    public async Task MemberExit_ExitAsync_sets_status_and_audit()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        db.Clients.Add(new Client
        {
            Id = clientId,
            InstitutionId = instId,
            FullName = "Test Member",
            ReferenceNo = "REF1",
            Status = "ACTIVE",
            JoinedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
        var service = new ClientService(db, new NumberSequenceService(db));
        var client = await service.ExitAsync(instId, clientId, "Relocated", userId, default);
        Assert.Equal("EXITED", client.Status);
        Assert.NotNull(client.ExitedAt);
        Assert.Equal("Relocated", client.ExitReason);
        var audit = await db.AuditEvents.AnyAsync(a => a.Action == "client-exited" && a.EntityId == clientId.ToString());
        Assert.True(audit);
    }

    [Fact]
    public async Task MemberExit_SuspendAsync_sets_status()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        db.Clients.Add(new Client
        {
            Id = clientId,
            InstitutionId = instId,
            FullName = "Test Member 2",
            ReferenceNo = "REF2",
            Status = "ACTIVE",
            JoinedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
        var service = new ClientService(db, new NumberSequenceService(db));
        var client = await service.SuspendAsync(instId, clientId, "Non-compliance", Guid.NewGuid(), default);
        Assert.Equal("SUSPENDED", client.Status);
    }

    [Fact]
    public async Task MemberExit_ReactivateAsync_restores_active()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        db.Clients.Add(new Client
        {
            Id = clientId,
            InstitutionId = instId,
            FullName = "Test Member 3",
            ReferenceNo = "REF3",
            Status = "SUSPENDED",
            JoinedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
        var service = new ClientService(db, new NumberSequenceService(db));
        var client = await service.ReactivateAsync(instId, clientId, Guid.NewGuid(), default);
        Assert.Equal("ACTIVE", client.Status);
        Assert.Null(client.ExitedAt);
    }

    [Fact]
    public async Task MemberGroupService_creates_group()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var service = new MemberGroupService(db, TimeProvider.System);
        var group = await service.CreateAsync(instId, "Test Group", "Description", null, Guid.NewGuid(), default);
        Assert.Equal("Test Group", group.Name);
        Assert.Equal("ACTIVE", group.Status);
    }

    [Fact]
    public async Task MemberGroupService_adds_and_removes_member()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        db.Clients.Add(new Client
        {
            Id = clientId,
            InstitutionId = instId,
            FullName = "Group Member",
            ReferenceNo = "REF5",
            Status = "ACTIVE",
            JoinedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
        var service = new MemberGroupService(db, TimeProvider.System);
        var group = await service.CreateAsync(instId, "Test Group 2", null, null, Guid.NewGuid(), default);
        var (addSuccess, _) = await service.AddMemberAsync(instId, group.Id, clientId, Guid.NewGuid(), default);
        Assert.True(addSuccess);
        var members = await service.GetMembersAsync(instId, group.Id, default);
        Assert.Single(members);
        var (removeSuccess, _) = await service.RemoveMemberAsync(instId, group.Id, clientId, Guid.NewGuid(), default);
        Assert.True(removeSuccess);
        var membersAfter = await service.GetMembersAsync(instId, group.Id, default);
        Assert.Empty(membersAfter);
    }

    [Fact]
    public async Task MemberGroupService_prevents_duplicate_member()
    {
        var dbName = Guid.NewGuid().ToString();
        using var db = CreateDb(dbName);
        var instId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        db.Clients.Add(new Client
        {
            Id = clientId,
            InstitutionId = instId,
            FullName = "Dup Member",
            ReferenceNo = "REF6",
            Status = "ACTIVE",
            JoinedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
        var service = new MemberGroupService(db, TimeProvider.System);
        var group = await service.CreateAsync(instId, "Dup Group", null, null, Guid.NewGuid(), default);
        await service.AddMemberAsync(instId, group.Id, clientId, Guid.NewGuid(), default);
        var (success, error) = await service.AddMemberAsync(instId, group.Id, clientId, Guid.NewGuid(), default);
        Assert.False(success);
        Assert.NotNull(error);
    }

    [Fact]
    public async Task TrialBalanceService_returns_balanced_report()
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
            AmountMinorUnits = 1000,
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
            PostingDate = DateOnly.FromDateTime(DateTime.UtcNow),
            ValueDate = DateOnly.FromDateTime(DateTime.UtcNow),
            Currency = "TZS",
            TotalDebitMinorUnits = 1000,
            TotalCreditMinorUnits = 1000,
            ActorUserId = Guid.NewGuid(),
            CreatedAt = DateTimeOffset.UtcNow
        });
        db.JournalLines.AddRange(
            new JournalLine { Id = Guid.NewGuid(), InstitutionId = instId, JournalEntryId = jeId, LedgerId = assetLedgerId, LedgerCode = "1000", LedgerName = "Cash", LineNo = 1, DebitMinorUnits = 1000, CreditMinorUnits = 0, Component = "Cash", Memo = "M" },
            new JournalLine { Id = Guid.NewGuid(), InstitutionId = instId, JournalEntryId = jeId, LedgerId = incomeLedgerId, LedgerCode = "4000", LedgerName = "Income", LineNo = 2, DebitMinorUnits = 0, CreditMinorUnits = 1000, Component = "Income", Memo = "M" });
        await db.SaveChangesAsync();

        var service = new TrialBalanceService(db);
        var report = await service.GetAsync(instId, null, default);
        Assert.True(report.Balanced);
        Assert.Equal(1000, report.TotalDebitMinorUnits);
        Assert.Equal(1000, report.TotalCreditMinorUnits);
    }

    [Fact]
    public async Task TrialBalanceService_returns_zero_for_empty_db()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var instId = Guid.NewGuid();
        var service = new TrialBalanceService(db);
        var report = await service.GetAsync(instId, null, default);
        Assert.True(report.Balanced);
        Assert.Equal(0, report.TotalDebitMinorUnits);
        Assert.Equal(0, report.TotalCreditMinorUnits);
    }
}
using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class AccountingSettingsServiceTests
{
    [Fact]
    public async Task Initial_general_settings_require_explicit_approved_values()
    {
        var institutionId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var service = new AccountingSettingsService(db);

        var (settings, error) = await service.UpdateGeneralSettingsAsync(
            institutionId,
            new UpdateAccountingSettingsRequest(null, null, null, null, null, null, null, null, null, null, null),
            CancellationToken.None);

        Assert.Null(settings);
        Assert.Contains("institution-approved", error, StringComparison.OrdinalIgnoreCase);
        Assert.Empty(await db.AccountingSettings.ToListAsync());
    }

    [Fact]
    public async Task Initial_general_settings_create_when_every_required_value_is_explicit()
    {
        var institutionId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var service = new AccountingSettingsService(db);

        var (settings, error) = await service.UpdateGeneralSettingsAsync(
            institutionId,
            new UpdateAccountingSettingsRequest("Institution", null, null, "TZS", "#,##0.00", 2, "yyyy-MM-dd", "Africa/Dar_es_Salaam", 0, 0, 834),
            CancellationToken.None);

        Assert.Null(error);
        Assert.NotNull(settings);
        Assert.Equal(834, settings.CountryId);
        Assert.Equal(0, settings.TaxPercentage);
        Assert.Equal(settings, await db.AccountingSettings.SingleAsync());
    }

    [Fact]
    public async Task Inter_branch_ledger_persists_an_active_institution_owned_ledger()
    {
        var institutionId = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        db.AccountingSettings.Add(new AccountingSettings { InstitutionId = institutionId });
        db.CoaGroups.Add(new CoaGroup
        {
            Id = groupId,
            InstitutionId = institutionId,
            Name = "Cash and cash equivalents",
            Code = "G1",
            GroupType = "Assets",
            IsActive = true
        });
        db.CoaLedgers.Add(new CoaLedger
        {
            Id = ledgerId,
            InstitutionId = institutionId,
            GroupId = groupId,
            Code = "1002",
            Name = "Cash on Hand",
            IsActive = true
        });
        await db.SaveChangesAsync();

        var service = new AccountingSettingsService(db);
        var (settings, error) = await service.SetInterBranchLedgerAsync(
            institutionId, ledgerId, CancellationToken.None);

        Assert.Null(error);
        Assert.Equal(ledgerId, settings?.InterBranchLedgerId);
        Assert.Equal(ledgerId, (await db.AccountingSettings.SingleAsync()).InterBranchLedgerId);
    }

    [Fact]
    public async Task Inter_branch_ledger_rejects_active_ledger_when_its_group_is_inactive()
    {
        var institutionId = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        db.AccountingSettings.Add(new AccountingSettings { InstitutionId = institutionId });
        db.CoaGroups.Add(new CoaGroup
        {
            Id = groupId,
            InstitutionId = institutionId,
            Name = "Inactive group",
            Code = "G1",
            GroupType = "Assets",
            IsActive = false
        });
        db.CoaLedgers.Add(new CoaLedger
        {
            Id = ledgerId,
            InstitutionId = institutionId,
            GroupId = groupId,
            Code = "1002",
            Name = "Cash",
            IsActive = true
        });
        await db.SaveChangesAsync();

        var service = new AccountingSettingsService(db);
        var (settings, error) = await service.SetInterBranchLedgerAsync(
            institutionId, ledgerId, CancellationToken.None);

        Assert.Null(settings);
        Assert.NotNull(error);
        Assert.Null((await db.AccountingSettings.SingleAsync()).InterBranchLedgerId);
    }
}

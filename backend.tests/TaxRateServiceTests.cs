using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class TaxRateServiceTests
{
    [Fact]
    public async Task Tax_rate_requires_at_least_one_component()
    {
        var (db, institutionId, actorId) = CreateDb();
        await using (db)
        {
            var service = new TaxRateService(db);
            var (rate, error) = await service.CreateAsync(
                institutionId, actorId, new TaxRateInput("VAT", "VAT", null, true, []), CancellationToken.None);

            Assert.Null(rate);
            Assert.Contains("component", error, StringComparison.OrdinalIgnoreCase);
            Assert.Empty(await db.TaxRates.ToListAsync());
        }
    }

    [Fact]
    public async Task Tax_component_requires_an_active_unambiguous_institution_ledger()
    {
        var (db, institutionId, actorId) = CreateDb();
        await using (db)
        {
            var service = new TaxRateService(db);
            var (rate, error) = await service.CreateAsync(
                institutionId, actorId,
                ValidInput("9999"), CancellationToken.None);

            Assert.Null(rate);
            Assert.Contains("not active", error, StringComparison.OrdinalIgnoreCase);
            Assert.Empty(await db.TaxRates.ToListAsync());
        }
    }

    [Fact]
    public async Task Tax_rate_persists_component_and_audit_against_existing_coa_ledger()
    {
        var (db, institutionId, actorId) = CreateDb();
        await using (db)
        {
            var service = new TaxRateService(db);
            var (rate, error) = await service.CreateAsync(
                institutionId, actorId, ValidInput("2001"), CancellationToken.None);

            Assert.Null(error);
            Assert.NotNull(rate);
            Assert.Single(rate.Components);
            Assert.Equal("2001", rate.Components[0].LedgerCode);
            Assert.Single(await db.TaxRates.ToListAsync());
            var audit = await db.AuditEvents.SingleAsync();
            Assert.Equal("tax-rate-created", audit.Action);
            Assert.Equal(rate.Id.ToString(), audit.EntityId);
        }
    }

    private static (EnterpriseDbContext Db, Guid InstitutionId, Guid ActorId) CreateDb()
    {
        var institutionId = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new EnterpriseDbContext(options);
        var groupId = Guid.NewGuid();
        db.CoaGroups.Add(new CoaGroup
        {
            Id = groupId,
            InstitutionId = institutionId,
            Name = "Tax liabilities",
            Code = "20",
            GroupType = "Liabilities and Owners Equity",
            IsActive = true
        });
        db.CoaLedgers.Add(new CoaLedger
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            GroupId = groupId,
            Name = "Tax payable",
            Code = "2001",
            IsActive = true
        });
        db.SaveChanges();
        return (db, institutionId, Guid.NewGuid());
    }

    private static TaxRateInput ValidInput(string ledgerCode) => new(
        "Value added tax", "VAT", "Approved tax rate", true,
        [new TaxComponentInput("VAT", "VAT", 18m, ledgerCode)]);
}

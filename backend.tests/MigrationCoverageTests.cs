using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Aimscams.Enterprise.Api.Tests;

public class MigrationCoverageTests
{
    [Fact]
    public void Fresh_database_migration_script_includes_auth_security_and_business_tables()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=synthetic;Username=synthetic;Password=synthetic")
            .Options;
        using var db = new EnterpriseDbContext(options);

        var migrations = db.Database.GetMigrations().ToArray();
        var script = db.GetService<IMigrator>().GenerateScript();

        Assert.Contains("20261116151357_AuthSecuritySessions", migrations);
        Assert.Contains("ALTER TABLE \"EmailChallenges\" ADD \"CreatedAt\"", script);
        Assert.Contains("CREATE TABLE \"AccountSecurityStates\"", script);
        Assert.Contains("CREATE TABLE \"PasswordResetGrants\"", script);
        Assert.Contains("CREATE TABLE \"StaffSessions\"", script);
        Assert.Contains("CREATE TABLE \"AuditEvents\"", script);
        Assert.Contains("CREATE TABLE \"Clients\"", script);
        Assert.Contains("CREATE TABLE \"RoleAccessGrants\"", script);
        Assert.Contains("CREATE TABLE IF NOT EXISTS \"LoanAccounts\"", script);
        Assert.Contains("CREATE TABLE IF NOT EXISTS \"LoanAccountCharges\"", script);
        Assert.Contains("20261127064957_AddTransactionProcessing", migrations);
        Assert.Contains("CREATE TABLE \"FinancialTransactions\"", script);
        Assert.Contains("CREATE TABLE \"JournalEntries\"", script);
        Assert.Contains("CREATE TABLE \"JournalLines\"", script);
        Assert.Contains("CREATE TABLE \"LedgerBalances\"", script);
        Assert.Contains("CREATE TABLE \"TransactionApprovals\"", script);
        Assert.Contains("CREATE TABLE \"ImportBatches\"", script);
        Assert.Contains("CREATE TABLE \"ImportRows\"", script);
        Assert.Contains("ADD \"EntityType\"", script);
        Assert.Contains("ADD \"EntityId\"", script);
        Assert.Contains("ADD \"CorrelationId\"", script);
        Assert.Contains("IX_FinancialTransactions_InstitutionId_BranchId", script);
        Assert.Contains("IX_ImportBatches_InstitutionId_BranchId", script);
        Assert.True(script.IndexOf("CREATE TABLE \"AuditEvents\"", StringComparison.Ordinal)
            < script.IndexOf("CREATE TABLE \"Clients\"", StringComparison.Ordinal));
        Assert.True(script.IndexOf("CREATE TABLE IF NOT EXISTS \"LoanAccounts\"", StringComparison.Ordinal)
            < script.IndexOf("CREATE TABLE IF NOT EXISTS \"LoanAccountCharges\"", StringComparison.Ordinal));
    }

    [Fact]
    public void Loan_product_charge_uses_its_declared_foreign_key()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=synthetic;Username=synthetic;Password=synthetic")
            .Options;
        using var db = new EnterpriseDbContext(options);

        var charge = db.Model.FindEntityType(typeof(LoanProductCharge))!;
        var foreignKey = charge.GetForeignKeys()
            .Single(key => key.PrincipalEntityType.ClrType == typeof(LoanProduct));

        Assert.Equal(nameof(LoanProductCharge.LoanProductId), foreignKey.Properties.Single().Name);
        Assert.Equal(nameof(LoanProductCharge.LoanProduct), foreignKey.DependentToPrincipal?.Name);
        Assert.Equal(nameof(LoanProduct.Charges), foreignKey.PrincipalToDependent?.Name);
    }

    [Fact]
    public void Transaction_and_ledger_concurrency_uses_postgresql_xmin()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=synthetic;Username=synthetic;Password=synthetic")
            .Options;
        using var db = new EnterpriseDbContext(options);

        foreach (var entityClrType in new[] { typeof(FinancialTransaction), typeof(LedgerBalance) })
        {
            var version = db.Model.FindEntityType(entityClrType)!.FindProperty("Version");
            Assert.NotNull(version);
            Assert.Equal(typeof(uint), version.ClrType);
            Assert.True(version.IsConcurrencyToken);
            Assert.Equal(ValueGenerated.OnAddOrUpdate, version.ValueGenerated);
            Assert.Equal("xmin", version.FindAnnotation("Relational:ColumnName")?.Value);
            Assert.Equal("xid", version.FindAnnotation("Relational:ColumnType")?.Value);
        }
    }

    [Fact]
    public void Financial_tables_index_branch_scope()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=synthetic;Username=synthetic;Password=synthetic")
            .Options;
        using var db = new EnterpriseDbContext(options);

        var transaction = db.Model.FindEntityType(typeof(FinancialTransaction))!;
        Assert.NotNull(transaction.FindProperty(nameof(FinancialTransaction.BranchId)));
        Assert.Contains(transaction.GetIndexes(), index =>
            index.Properties.Select(property => property.Name)
                .SequenceEqual(new[]
                {
                    nameof(FinancialTransaction.InstitutionId),
                    nameof(FinancialTransaction.BranchId)
                }));

        var batch = db.Model.FindEntityType(typeof(ImportBatch))!;
        Assert.NotNull(batch.FindProperty(nameof(ImportBatch.BranchId)));
        Assert.Contains(batch.GetIndexes(), index =>
            index.Properties.Select(property => property.Name)
                .SequenceEqual(new[]
                {
                    nameof(ImportBatch.InstitutionId),
                    nameof(ImportBatch.BranchId)
                }));
    }

    [Fact]
    public void Audit_events_include_entity_and_correlation_metadata()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=synthetic;Username=synthetic;Password=synthetic")
            .Options;
        using var db = new EnterpriseDbContext(options);

        var audit = db.Model.FindEntityType(typeof(AuditEvent))!;
        Assert.Equal(64, audit.FindProperty(nameof(AuditEvent.EntityType))!.GetMaxLength());
        Assert.Equal(64, audit.FindProperty(nameof(AuditEvent.EntityId))!.GetMaxLength());
        Assert.Equal(128, audit.FindProperty(nameof(AuditEvent.CorrelationId))!.GetMaxLength());
    }
}
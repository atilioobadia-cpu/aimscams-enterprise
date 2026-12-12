using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanDisbursementReportTests
{
    [Fact]
    public async Task Returns_all_posted_disbursements_within_branch_and_date_scope()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var date = new DateOnly(2026, 1, 10);
        for (var i = 0; i < 501; i++)
            db.FinancialTransactions.Add(new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                BranchId = branch,
                Number = $"D-{i}",
                LoanAccountId = Guid.NewGuid(),
                LoanOperation = "DISBURSEMENT",
                LoanPrincipalMinorUnits = 100,
                Currency = "TZS",
                ValueDate = date,
                Status = TransactionStatus.Posted,
                PostedAt = DateTimeOffset.UtcNow,
            });
        db.FinancialTransactions.AddRange(
            new FinancialTransaction { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = Guid.NewGuid(), LoanOperation = "DISBURSEMENT", Status = TransactionStatus.Posted, ValueDate = date },
            new FinancialTransaction { Id = Guid.NewGuid(), InstitutionId = Guid.NewGuid(), BranchId = branch, LoanOperation = "DISBURSEMENT", Status = TransactionStatus.Posted, ValueDate = date },
            new FinancialTransaction { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, LoanOperation = "DISBURSEMENT", Status = TransactionStatus.Draft, ValueDate = date },
            new FinancialTransaction { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, LoanOperation = "REPAYMENT", Status = TransactionStatus.Posted, ValueDate = date },
            new FinancialTransaction { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = branch, LoanOperation = "DISBURSEMENT", Status = TransactionStatus.Posted, ValueDate = date.AddDays(-1) });
        await db.SaveChangesAsync();

        var service = new TransactionPostingService(db, TimeProvider.System, new LoanInterestRecalculationService(db), new CoaContractService(db));
        var scope = new BranchScope(institution, Guid.NewGuid(), false, [branch]);
        var first = await service.GetLoanDisbursementsAsync(scope, date, date, 1, 500, CancellationToken.None);
        var second = await service.GetLoanDisbursementsAsync(scope, date, date, 2, 500, CancellationToken.None);

        Assert.Equal(501, first.Total);
        Assert.Equal(500, first.Rows.Count);
        Assert.Single(second.Rows);
        Assert.Equal(501, first.Rows.Concat(second.Rows).Select(row => row.Id).Distinct().Count());
        Assert.All(first.Rows.Concat(second.Rows), row => Assert.Equal(100, row.PrincipalMinorUnits));
    }

    [Fact]
    public async Task Rejects_a_reversed_date_range()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var service = new TransactionPostingService(db, TimeProvider.System, new LoanInterestRecalculationService(db), new CoaContractService(db));
        var scope = new BranchScope(Guid.NewGuid(), Guid.NewGuid(), true, []);

        await Assert.ThrowsAsync<ArgumentException>(() => service.GetLoanDisbursementsAsync(
            scope, new DateOnly(2026, 2, 1), new DateOnly(2026, 1, 31), 1, 100, CancellationToken.None));
    }

    [Fact]
    public async Task Returns_original_minor_units_and_value_date_without_rounding()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var date = new DateOnly(2026, 3, 1);
        var accountId = Guid.NewGuid();
        db.FinancialTransactions.Add(new FinancialTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branch,
            Number = "D-1",
            LoanAccountId = accountId,
            LoanOperation = "DISBURSEMENT",
            LoanPrincipalMinorUnits = 12345,
            LoanManagementFeeMinorUnits = 125,
            Currency = "TZS",
            ValueDate = date,
            Status = TransactionStatus.Posted,
        });
        await db.SaveChangesAsync();
        var service = new TransactionPostingService(db, TimeProvider.System, new LoanInterestRecalculationService(db), new CoaContractService(db));
        var scope = new BranchScope(institution, Guid.NewGuid(), false, [branch]);

        var result = await service.GetLoanDisbursementsAsync(scope, date, date, 1, 100, CancellationToken.None);
        var row = Assert.Single(result.Rows);

        Assert.Equal(accountId, row.LoanAccountId);
        Assert.Equal(date, row.ValueDate);
        Assert.Equal("TZS", row.Currency);
        Assert.Equal(12345, row.PrincipalMinorUnits);
        Assert.Equal(125, row.ManagementFeeMinorUnits);
    }

    [Theory]
    [InlineData(0, 100)]
    [InlineData(1, 0)]
    [InlineData(1, 501)]
    [InlineData(int.MaxValue, 500)]
    public async Task Rejects_invalid_pagination(int page, int pageSize)
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var service = new TransactionPostingService(db, TimeProvider.System, new LoanInterestRecalculationService(db), new CoaContractService(db));
        var scope = new BranchScope(Guid.NewGuid(), Guid.NewGuid(), true, []);
        var date = new DateOnly(2026, 1, 1);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.GetLoanDisbursementsAsync(scope, date, date, page, pageSize, CancellationToken.None));
    }
}



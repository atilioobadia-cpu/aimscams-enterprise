using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record SavingsShareReconciliationAccountItem(
    Guid SavingsAccountId,
    string AccountNumber,
    string? AccountName,
    Guid ProductId,
    long SubsidiaryBalanceMinorUnits);

public sealed record SavingsShareReconciliationItem(
    Guid ProductId,
    string ProductName,
    string ProductType,
    string ControlLedgerCode,
    long GlDebitMinorUnits,
    long GlCreditMinorUnits,
    long GlNetMinorUnits,
    long SubsidiaryBalanceMinorUnits,
    int SubsidiaryAccountCount,
    long VarianceMinorUnits,
    bool IsReconciled);

public sealed record SavingsShareReconciliationView(
    Guid InstitutionId,
    IReadOnlyList<SavingsShareReconciliationItem> Items,
    IReadOnlyList<SavingsShareReconciliationAccountItem> Accounts,
    long TotalGlNetMinorUnits,
    long TotalSubsidiaryBalanceMinorUnits,
    long TotalVarianceMinorUnits,
    bool IsReconciled);

public sealed class SavingsShareReconciliationService(EnterpriseDbContext db)
{
    public async Task<SavingsShareReconciliationView> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var products = await db.SavingsProducts.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var ledgerBalances = await db.LedgerBalances.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId).ToDictionaryAsync(l => l.Code, l => l.Id, cancellationToken);
        var savingsAccounts = await db.SavingsAccounts.AsNoTracking()
            .Where(a => a.InstitutionId == institutionId).ToListAsync(cancellationToken);

        var accounts = savingsAccounts.Select(a =>
        {
            var product = products.FirstOrDefault(p => p.Id == a.ProductId);
            return new SavingsShareReconciliationAccountItem(
                a.Id, a.AccountNumber, a.AccountName, a.ProductId, a.BalanceMinorUnits);
        }).ToList();

        var items = new List<SavingsShareReconciliationItem>();
        foreach (var product in products)
        {
            Guid? ledgerId = null;
            if (!string.IsNullOrWhiteSpace(product.GeneralLedgerCode) && ledgers.TryGetValue(product.GeneralLedgerCode, out var id))
                ledgerId = id;
            var balance = ledgerId.HasValue
                ? ledgerBalances.FirstOrDefault(b => b.LedgerId == ledgerId.Value)
                : null;
            var productAccounts = savingsAccounts.Where(a => a.ProductId == product.Id).ToList();
            var subsidiaryTotal = productAccounts.Sum(a => a.BalanceMinorUnits);
            // Savings and share control accounts are credit-normal liabilities:
            // the subsidiary balance must equal credits minus debits, not debit minus credit.
            var glBalance = (balance?.CreditMinorUnits ?? 0) - (balance?.DebitMinorUnits ?? 0);
            items.Add(new SavingsShareReconciliationItem(
                product.Id, product.Name, product.Type, product.GeneralLedgerCode ?? "",
                balance?.DebitMinorUnits ?? 0, balance?.CreditMinorUnits ?? 0, glBalance,
                subsidiaryTotal, productAccounts.Count, glBalance - subsidiaryTotal,
                glBalance == subsidiaryTotal));
        }

        return new SavingsShareReconciliationView(
            institutionId, items, accounts,
            items.Sum(i => i.GlNetMinorUnits),
            items.Sum(i => i.SubsidiaryBalanceMinorUnits),
            items.Sum(i => i.VarianceMinorUnits),
            items.All(i => i.IsReconciled));
    }
}

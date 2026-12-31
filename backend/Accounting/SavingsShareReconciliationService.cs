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
    bool IsReconciled,
    string LedgerMappingStatus,
    bool HasSourceData);

public sealed record SavingsShareReconciliationView(
    Guid InstitutionId,
    IReadOnlyList<SavingsShareReconciliationItem> Items,
    IReadOnlyList<SavingsShareReconciliationAccountItem> Accounts,
    long TotalGlNetMinorUnits,
    long TotalSubsidiaryBalanceMinorUnits,
    long TotalVarianceMinorUnits,
    bool IsReconciled)
{
    public bool HasSourceData => Accounts.Count > 0 || Items.Any(i => i.HasSourceData);
}

public sealed class SavingsShareReconciliationService(EnterpriseDbContext db)
{
    public async Task<SavingsShareReconciliationView> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var products = await db.SavingsProducts.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var ledgerBalances = await db.LedgerBalances.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var ledgersByCode = (await db.CoaLedgers.AsNoTracking()
                .Where(l => l.InstitutionId == institutionId).ToListAsync(cancellationToken))
            .GroupBy(l => l.Code, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.ToList(), StringComparer.OrdinalIgnoreCase);
        var savingsAccounts = await db.SavingsAccounts.AsNoTracking()
            .Where(a => a.InstitutionId == institutionId).ToListAsync(cancellationToken);

        var accounts = savingsAccounts.Select(a =>
            new SavingsShareReconciliationAccountItem(
                a.Id, a.AccountNumber, a.AccountName, a.ProductId, a.BalanceMinorUnits)).ToList();

        var items = new List<SavingsShareReconciliationItem>();
        foreach (var product in products)
        {
            List<CoaLedger>? matchingLedgers = null;
            if (!string.IsNullOrWhiteSpace(product.GeneralLedgerCode))
                ledgersByCode.TryGetValue(product.GeneralLedgerCode.Trim(), out matchingLedgers);
            var uniquelyMappedLedger = matchingLedgers is { Count: 1 } ? matchingLedgers[0] : null;
            var balance = uniquelyMappedLedger is not null
                ? ledgerBalances.FirstOrDefault(b => b.LedgerId == uniquelyMappedLedger.Id)
                : null;
            var productAccounts = savingsAccounts.Where(a => a.ProductId == product.Id).ToList();
            var subsidiaryTotal = productAccounts.Sum(a => a.BalanceMinorUnits);
            // Savings and share control accounts are credit-normal liabilities:
            // the subsidiary balance must equal credits minus debits, not debit minus credit.
            var glBalance = (balance?.CreditMinorUnits ?? 0) - (balance?.DebitMinorUnits ?? 0);
            var hasLedgerActivity = matchingLedgers?.Any(ledger => ledgerBalances.Any(entry =>
                entry.LedgerId == ledger.Id && (entry.DebitMinorUnits != 0 || entry.CreditMinorUnits != 0))) == true;
            var hasProductSourceData = productAccounts.Count > 0 || hasLedgerActivity;
            var mappingStatus = matchingLedgers switch
            {
                { Count: 1 } => "Mapped",
                { Count: > 1 } => "Ambiguous",
                _ => "Unmapped"
            };
            var reconciled = !hasProductSourceData ||
                (uniquelyMappedLedger is not null && glBalance == subsidiaryTotal);
            items.Add(new SavingsShareReconciliationItem(
                product.Id, product.Name, product.Type, product.GeneralLedgerCode ?? "",
                balance?.DebitMinorUnits ?? 0, balance?.CreditMinorUnits ?? 0, glBalance,
                subsidiaryTotal, productAccounts.Count, glBalance - subsidiaryTotal,
                reconciled, mappingStatus, hasProductSourceData));
        }

        var shareProducts = await db.ShareProducts.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var shareAccounts = shareProducts.Count == 0
            ? []
            : await db.ShareAccounts.AsNoTracking()
                .Where(a => a.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var ledgersById = shareProducts.Count == 0
            ? new Dictionary<Guid, CoaLedger>()
            : await db.CoaLedgers.AsNoTracking()
                .Where(l => l.InstitutionId == institutionId)
                .ToDictionaryAsync(l => l.Id, cancellationToken);

        foreach (var shareProduct in shareProducts)
        {
            ledgersById.TryGetValue(shareProduct.ShareCapitalLedgerId, out var shareLedger);
            var balance = shareLedger is not null
                ? ledgerBalances.FirstOrDefault(b => b.LedgerId == shareLedger.Id)
                : null;
            var productShareAccounts = shareAccounts.Where(a => a.ShareProductId == shareProduct.Id).ToList();
            var subsidiaryTotal = productShareAccounts.Sum(a => a.TotalPaidMinorUnits);
            var glBalance = (balance?.CreditMinorUnits ?? 0) - (balance?.DebitMinorUnits ?? 0);
            var hasLedgerActivity = balance is not null && (balance.DebitMinorUnits != 0 || balance.CreditMinorUnits != 0);
            var hasProductSourceData = productShareAccounts.Count > 0 || hasLedgerActivity;
            var mappingStatus = shareLedger is not null ? "Mapped" : "Unmapped";
            var reconciled = !hasProductSourceData || (shareLedger is not null && glBalance == subsidiaryTotal);
            items.Add(new SavingsShareReconciliationItem(
                shareProduct.Id, shareProduct.Name, "Shares", shareLedger?.Code ?? "",
                balance?.DebitMinorUnits ?? 0, balance?.CreditMinorUnits ?? 0, glBalance,
                subsidiaryTotal, productShareAccounts.Count, glBalance - subsidiaryTotal,
                reconciled, mappingStatus, hasProductSourceData));
        }

        return new SavingsShareReconciliationView(
            institutionId, items, accounts,
            items.Sum(i => i.GlNetMinorUnits),
            items.Sum(i => i.SubsidiaryBalanceMinorUnits),
            items.Sum(i => i.VarianceMinorUnits),
            (savingsAccounts.Count > 0 || shareAccounts.Count > 0 || items.Any(i => i.HasSourceData))
                && savingsAccounts.All(account => products.Any(product => product.Id == account.ProductId))
                && (shareProducts.Count == 0 || shareAccounts.All(account => account.ShareProductId is null || shareProducts.Any(product => product.Id == account.ShareProductId)))
                && items.All(i => i.IsReconciled));
    }
}

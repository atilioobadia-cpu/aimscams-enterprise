using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record DoctypeNumberSpec(
    string DoctypeCode,
    string Key,
    string Label,
    string Prefix,
    int SequenceDigits);

public sealed record NumberSequenceSummary(
    string DoctypeCode,
    string Key,
    string Label,
    string Prefix,
    string SampleFormat,
    int ExistingCount,
    string NextNumber);

/// <summary>
/// Generates systemwide, institution-scoped, digits-only identifiers following
/// the shared pattern: [9532][2-digit doctype code][4+ digit sequence].
/// For example: Members 9532000001, Cash/Bank 9532010001, Savings 9532020001,
/// Loans 9532030001, Shares 9532040001, Term Deposits 9532050001.
/// </summary>
public sealed class NumberSequenceService(EnterpriseDbContext db)
{
    public const string InstitutionPrefix = "9532";
    public const int SequenceDigits = 4;

    public const string MemberPrefix = "953200";
    public const string CashBankAccountPrefix = "953201";
    public const string SavingsAccountPrefix = "953202";
    public const string LoanAccountPrefix = "953203";
    public const string ShareAccountPrefix = "953204";
    public const string TermDepositAccountPrefix = "953205";
    public const string TransactionPrefix = "953206";
    public const string JournalEntryPrefix = "953207";
    public const string CollectionCasePrefix = "953208";
    public const string MobileMoneyPrefix = "953209";
    public const string CollectionSheetPrefix = "953210";
    public const string ImportBatchPrefix = "953211";
    public const string FixedAssetPrefix = "953212";
    public const string SavingsProductPrefix = "953213";
    public const string ReferencePrefix = "953214";
    public const string LoanApplicationPrefix = "953215";
    public const string ProductChargePrefix = "953216";

    public const int LoanAccountDigits = SequenceDigits;

    private const int MemberDigits = SequenceDigits;
    private const int CashBankAccountDigits = SequenceDigits;
    private const int SavingsAccountDigits = SequenceDigits;
    private const int ShareAccountDigits = SequenceDigits;
    private const int TermDepositAccountDigits = SequenceDigits;
    private const int TransactionDigits = SequenceDigits;
    private const int JournalEntryDigits = SequenceDigits;
    private const int CollectionCaseDigits = SequenceDigits;
    private const int MobileMoneyDigits = SequenceDigits;
    private const int CollectionSheetDigits = SequenceDigits;
    private const int ImportBatchDigits = SequenceDigits;
    private const int FixedAssetDigits = SequenceDigits;
    private const int SavingsProductDigits = SequenceDigits;
    private const int ReferenceDigits = SequenceDigits;
    private const int LoanApplicationDigits = SequenceDigits;
    private const int ProductChargeDigits = SequenceDigits;

    public static readonly IReadOnlyList<DoctypeNumberSpec> Registry =
    [
        new("00", "members", "Members / Clients", MemberPrefix, MemberDigits),
        new("01", "cash_bank_accounts", "Cash & Bank Accounts", CashBankAccountPrefix, CashBankAccountDigits),
        new("02", "savings_accounts", "Savings Accounts", SavingsAccountPrefix, SavingsAccountDigits),
        new("03", "loan_accounts", "Loan Accounts", LoanAccountPrefix, LoanAccountDigits),
        new("04", "share_accounts", "Share Accounts", ShareAccountPrefix, ShareAccountDigits),
        new("05", "term_deposit_accounts", "Term Deposit Accounts", TermDepositAccountPrefix, TermDepositAccountDigits),
        new("06", "financial_transactions", "Financial Transactions", TransactionPrefix, TransactionDigits),
        new("07", "journal_entries", "Journal Entries", JournalEntryPrefix, JournalEntryDigits),
        new("08", "collection_cases", "Collection Cases", CollectionCasePrefix, CollectionCaseDigits),
        new("09", "mobile_money_transactions", "Mobile Money Transactions", MobileMoneyPrefix, MobileMoneyDigits),
        new("10", "collection_sheets", "Collection Sheets", CollectionSheetPrefix, CollectionSheetDigits),
        new("11", "import_batches", "Import Batches", ImportBatchPrefix, ImportBatchDigits),
        new("12", "fixed_assets", "Fixed Assets", FixedAssetPrefix, FixedAssetDigits),
        new("13", "savings_products", "Savings Products", SavingsProductPrefix, SavingsProductDigits),
        new("14", "client_references", "Client Reference Numbers", ReferencePrefix, ReferenceDigits),
        new("15", "loan_applications", "Loan Applications", LoanApplicationPrefix, LoanApplicationDigits),
        new("16", "product_charges", "Product Charges (Fees & Penalties)", ProductChargePrefix, ProductChargeDigits),
    ];

    public static bool IsDigitsOnly(string? value) =>
        !string.IsNullOrWhiteSpace(value) && value.Trim().All(char.IsDigit);

    public async Task<string> NextMemberNoAsync(Guid institutionId, IReadOnlyCollection<string>? excluded, CancellationToken cancellationToken)
    {
        var values = await ClientIdentifierValuesAsync(institutionId, cancellationToken);
        return Format(MemberPrefix, MemberDigits, NextValue(values, MemberPrefix, MemberDigits, excluded));
    }

    public async Task<string> NextReferenceNoAsync(Guid institutionId, IReadOnlyCollection<string>? excluded, CancellationToken cancellationToken)
    {
        var values = await ClientIdentifierValuesAsync(institutionId, cancellationToken);
        return Format(ReferencePrefix, ReferenceDigits, NextValue(values, ReferencePrefix, ReferenceDigits, excluded));
    }

    public Task<bool> MemberNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken) =>
        ClientNumberExistsAsync(institutionId, value, cancellationToken);

    public Task<bool> ReferenceNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken) =>
        ClientNumberExistsAsync(institutionId, value, cancellationToken);

    public Task<bool> ClientNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken)
    {
        return db.Clients.AnyAsync(client => client.InstitutionId == institutionId &&
            (client.MemberNo == value || client.ReferenceNo == value), cancellationToken);
    }

    private async Task<List<string?>> ClientIdentifierValuesAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var clients = await db.Clients
            .AsNoTracking()
            .Where(client => client.InstitutionId == institutionId)
            .Select(client => new { client.MemberNo, client.ReferenceNo })
            .ToListAsync(cancellationToken);
        var local = db.Clients.Local
            .Where(client => client.InstitutionId == institutionId)
            .SelectMany(client => new[] { client.MemberNo, client.ReferenceNo });
        return clients.SelectMany(client => new[] { client.MemberNo, client.ReferenceNo }).Concat(local).ToList();
    }

    public async Task<string> NextCashBankAccountNumberAsync(Guid institutionId, IReadOnlyCollection<string>? excluded, CancellationToken cancellationToken)
    {
        var values = await db.CashBankAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.CashBankAccounts.Local
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber));
        return Format(CashBankAccountPrefix, CashBankAccountDigits, NextValue(values, CashBankAccountPrefix, CashBankAccountDigits, excluded));
    }

    public async Task<string> NextSavingsAccountNumberAsync(Guid institutionId, string? excluded, CancellationToken cancellationToken)
    {
        var values = await db.SavingsAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.SavingsAccounts.Local
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber));
        return Format(SavingsAccountPrefix, SavingsAccountDigits, NextValue(values, SavingsAccountPrefix, SavingsAccountDigits, AsExclusions(excluded)));
    }

    public Task<bool> SavingsAccountNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken) =>
        db.SavingsAccounts.AnyAsync(account => account.InstitutionId == institutionId &&
            account.AccountNumber == value, cancellationToken);

    public async Task<string> NextSavingsProductAccountNumberAsync(Guid institutionId, string? excluded, CancellationToken cancellationToken)
    {
        var values = await db.SavingsProducts
            .AsNoTracking()
            .Where(product => product.InstitutionId == institutionId)
            .Select(product => product.AccountNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.SavingsProducts.Local
            .Where(product => product.InstitutionId == institutionId)
            .Select(product => product.AccountNumber));
        return Format(SavingsProductPrefix, SavingsProductDigits, NextValue(values, SavingsProductPrefix, SavingsProductDigits, AsExclusions(excluded)));
    }

    public Task<bool> SavingsProductAccountNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken) =>
        db.SavingsProducts.AnyAsync(product => product.InstitutionId == institutionId &&
            product.AccountNumber == value, cancellationToken);

    public async Task<string> NextLoanAccountNumberAsync(Guid institutionId, string? excluded, CancellationToken cancellationToken)
    {
        var values = await db.LoanAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.LoanAccounts.Local
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber));
        return Format(LoanAccountPrefix, LoanAccountDigits, NextValue(values, LoanAccountPrefix, LoanAccountDigits, AsExclusions(excluded)));
    }

    public Task<bool> LoanAccountNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken) =>
        db.LoanAccounts.AnyAsync(account => account.InstitutionId == institutionId &&
            account.AccountNumber == value, cancellationToken);

    public async Task<string> NextShareAccountNumberAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var values = await db.ShareAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.ShareAccounts.Local
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber));
        return Format(ShareAccountPrefix, ShareAccountDigits, NextValue(values, ShareAccountPrefix, ShareAccountDigits, null));
    }

    public async Task<string> NextTermDepositAccountNumberAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var values = await db.TermDepositAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.TermDepositAccounts.Local
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber));
        return Format(TermDepositAccountPrefix, TermDepositAccountDigits, NextValue(values, TermDepositAccountPrefix, TermDepositAccountDigits, null));
    }

    public async Task<string> NextTransactionNumberAsync(Guid institutionId, CancellationToken cancellationToken, IReadOnlyCollection<string>? excluded = null)
    {
        if (db.Database.IsRelational() && db.Database.CurrentTransaction is not null)
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(424241)", cancellationToken);
        var values = await db.FinancialTransactions
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.Number.StartsWith(TransactionPrefix))
            .Select(item => item.Number)
            .ToListAsync(cancellationToken);
        values.AddRange(db.FinancialTransactions.Local
            .Where(item => item.InstitutionId == institutionId)
            .Select(item => item.Number));
        return Format(TransactionPrefix, TransactionDigits, NextValue(values, TransactionPrefix, TransactionDigits, excluded));
    }

    public async Task<string> NextJournalNumberAsync(Guid institutionId, CancellationToken cancellationToken, IReadOnlyCollection<string>? excluded = null)
    {
        if (db.Database.IsRelational() && db.Database.CurrentTransaction is not null)
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(424242)", cancellationToken);
        var values = await db.JournalEntries
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.Number.StartsWith(JournalEntryPrefix))
            .Select(item => item.Number)
            .ToListAsync(cancellationToken);
        values.AddRange(db.JournalEntries.Local
            .Where(item => item.InstitutionId == institutionId)
            .Select(item => item.Number));
        return Format(JournalEntryPrefix, JournalEntryDigits, NextValue(values, JournalEntryPrefix, JournalEntryDigits, excluded));
    }

    public async Task<string> NextCollectionCaseNumberAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var values = await db.CollectionCases
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.CaseNumber.StartsWith(CollectionCasePrefix))
            .Select(item => item.CaseNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.CollectionCases.Local
            .Where(item => item.InstitutionId == institutionId)
            .Select(item => item.CaseNumber));
        return Format(CollectionCasePrefix, CollectionCaseDigits, NextValue(values, CollectionCasePrefix, CollectionCaseDigits, null));
    }

    public async Task<string> NextMobileMoneyReferenceAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var values = await db.MobileMoneyTransactions
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.InternalReference.StartsWith(MobileMoneyPrefix))
            .Select(item => item.InternalReference)
            .ToListAsync(cancellationToken);
        values.AddRange(db.MobileMoneyTransactions.Local
            .Where(item => item.InstitutionId == institutionId)
            .Select(item => item.InternalReference));
        return Format(MobileMoneyPrefix, MobileMoneyDigits, NextValue(values, MobileMoneyPrefix, MobileMoneyDigits, null));
    }

    public async Task<string> NextCollectionSheetNumberAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var batchCount = await db.CollectionSheetBatches
            .AsNoTracking()
            .CountAsync(item => item.InstitutionId == institutionId, cancellationToken);
        var refs = await db.FinancialTransactions
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.Reference.StartsWith(CollectionSheetPrefix))
            .Select(item => item.Reference)
            .ToListAsync(cancellationToken);
        var maxFromRefs = NextValue(refs, CollectionSheetPrefix, CollectionSheetDigits, null);
        var next = Math.Max(batchCount + 1, maxFromRefs);
        return Format(CollectionSheetPrefix, CollectionSheetDigits, next);
    }

    public async Task<string> NextImportBatchNumberAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var values = await db.ImportBatches
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.Reference.StartsWith(ImportBatchPrefix))
            .Select(item => item.Reference)
            .ToListAsync(cancellationToken);
        values.AddRange(db.ImportBatches.Local
            .Where(item => item.InstitutionId == institutionId)
            .Select(item => item.Reference));
        return Format(ImportBatchPrefix, ImportBatchDigits, NextValue(values, ImportBatchPrefix, ImportBatchDigits, null));
    }

    public async Task<string> NextFixedAssetNumberAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var values = await db.FixedAssets
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.AssetNumber.StartsWith(FixedAssetPrefix))
            .Select(item => item.AssetNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.FixedAssets.Local
            .Where(item => item.InstitutionId == institutionId)
            .Select(item => item.AssetNumber));
        return Format(FixedAssetPrefix, FixedAssetDigits, NextValue(values, FixedAssetPrefix, FixedAssetDigits, null));
    }

    public async Task<string> NextLoanApplicationNumberAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var values = await db.LoanApplications
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.ApplicationNumber.StartsWith(LoanApplicationPrefix))
            .Select(item => item.ApplicationNumber)
            .ToListAsync(cancellationToken);
        values.AddRange(db.LoanApplications.Local
            .Where(item => item.InstitutionId == institutionId)
            .Select(item => item.ApplicationNumber));
        return Format(LoanApplicationPrefix, LoanApplicationDigits, NextValue(values, LoanApplicationPrefix, LoanApplicationDigits, null));
    }

    public async Task<string> NextProductChargeAccountNumberAsync(Guid institutionId, IReadOnlyCollection<string>? excluded, CancellationToken cancellationToken)
    {
        var productIds = await db.LoanProducts
            .AsNoTracking()
            .Where(product => product.InstitutionId == institutionId)
            .Select(product => product.Id)
            .ToListAsync(cancellationToken);
        var values = await db.LoanProductCharges
            .AsNoTracking()
            .Where(charge => productIds.Contains(charge.LoanProductId))
            .Select(charge => charge.AccountNumber)
            .ToListAsync(cancellationToken);
        var productIdSet = new HashSet<Guid>(productIds);
        values.AddRange(db.LoanProductCharges.Local
            .Where(charge => productIdSet.Contains(charge.LoanProductId) || charge.LoanProduct?.InstitutionId == institutionId)
            .Select(charge => charge.AccountNumber));
        return Format(ProductChargePrefix, ProductChargeDigits, NextValue(values, ProductChargePrefix, ProductChargeDigits, excluded));
    }

    public async Task<IReadOnlyList<NumberSequenceSummary>> ListSequencesAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var results = new List<NumberSequenceSummary>(Registry.Count);
        foreach (var spec in Registry)
        {
            var (count, next) = spec.Key switch
            {
                "members" => (
                    await db.Clients.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId && c.MemberNo != null, cancellationToken),
                    await NextMemberNoAsync(institutionId, null, cancellationToken)),
                "cash_bank_accounts" => (
                    await db.CashBankAccounts.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextCashBankAccountNumberAsync(institutionId, null, cancellationToken)),
                "savings_accounts" => (
                    await db.SavingsAccounts.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextSavingsAccountNumberAsync(institutionId, null, cancellationToken)),
                "loan_accounts" => (
                    await db.LoanAccounts.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextLoanAccountNumberAsync(institutionId, null, cancellationToken)),
                "share_accounts" => (
                    await db.ShareAccounts.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextShareAccountNumberAsync(institutionId, cancellationToken)),
                "term_deposit_accounts" => (
                    await db.TermDepositAccounts.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextTermDepositAccountNumberAsync(institutionId, cancellationToken)),
                "financial_transactions" => (
                    await db.FinancialTransactions.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextTransactionNumberAsync(institutionId, cancellationToken)),
                "journal_entries" => (
                    await db.JournalEntries.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextJournalNumberAsync(institutionId, cancellationToken)),
                "collection_cases" => (
                    await db.CollectionCases.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextCollectionCaseNumberAsync(institutionId, cancellationToken)),
                "mobile_money_transactions" => (
                    await db.MobileMoneyTransactions.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextMobileMoneyReferenceAsync(institutionId, cancellationToken)),
                "collection_sheets" => (
                    await db.CollectionSheetBatches.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextCollectionSheetNumberAsync(institutionId, cancellationToken)),
                "import_batches" => (
                    await db.ImportBatches.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextImportBatchNumberAsync(institutionId, cancellationToken)),
                "fixed_assets" => (
                    await db.FixedAssets.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextFixedAssetNumberAsync(institutionId, cancellationToken)),
                "savings_products" => (
                    await db.SavingsProducts.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextSavingsProductAccountNumberAsync(institutionId, null, cancellationToken)),
                "client_references" => (
                    await db.Clients.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextReferenceNoAsync(institutionId, null, cancellationToken)),
                "loan_applications" => (
                    await db.LoanApplications.AsNoTracking().CountAsync(c => c.InstitutionId == institutionId, cancellationToken),
                    await NextLoanApplicationNumberAsync(institutionId, cancellationToken)),
                "product_charges" => (
                    await (from charge in db.LoanProductCharges.AsNoTracking()
                           join product in db.LoanProducts.AsNoTracking() on charge.LoanProductId equals product.Id
                           where product.InstitutionId == institutionId
                           select charge.Id).CountAsync(cancellationToken),
                    await NextProductChargeAccountNumberAsync(institutionId, null, cancellationToken)),
                _ => (0, Format(spec.Prefix, spec.SequenceDigits, 1))
            };
            results.Add(new NumberSequenceSummary(
                spec.DoctypeCode,
                spec.Key,
                spec.Label,
                spec.Prefix,
                Format(spec.Prefix, spec.SequenceDigits, 1),
                count,
                next));
        }
        return results;
    }

    private static long NextValue(IEnumerable<string?> values, string prefix, int digits, IReadOnlyCollection<string>? excluded)
    {
        var excludedValues = excluded is null ? null : new HashSet<string>(excluded, StringComparer.Ordinal);
        var max = 0L;
        foreach (var value in values)
        {
            if (string.IsNullOrWhiteSpace(value)) continue;
            var trimmed = value.Trim();
            if (excludedValues?.Contains(trimmed) ?? false) continue;
            if (!trimmed.StartsWith(prefix, StringComparison.Ordinal)) continue;
            var suffix = trimmed[prefix.Length..];
            if (suffix.Length < digits || !suffix.All(char.IsDigit)) continue;
            if (long.TryParse(suffix, out var parsed) && parsed > max) max = parsed;
        }
        return max + 1;
    }

    private static IReadOnlyCollection<string>? AsExclusions(string? excluded) =>
        excluded is null ? null : new[] { excluded };

    private static string Format(string prefix, int digits, long value) =>
        prefix + value.ToString("D" + digits);
}

using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Generates read-only, institution-scoped identifiers from synthetic AIMSCAMS prefixes.
/// Literal identifiers observed in reference systems are never copied.
/// </summary>
public sealed class NumberSequenceService(EnterpriseDbContext db)
{
    public const string MemberPrefix = "9532";
    public const string ReferencePrefix = "13";
    public const string SavingsAccountPrefix = "90000";
    public const string SavingsProductPrefix = "9200";
    public const string LoanAccountPrefix = "509532";
    public const int LoanAccountDigits = 8;

    private const int MemberDigits = 6;
    private const int ReferenceDigits = 4;
    private const int SavingsAccountDigits = 7;
    private const int SavingsProductDigits = 6;

    public async Task<string> NextMemberNoAsync(Guid institutionId, IReadOnlyCollection<string>? excluded, CancellationToken cancellationToken)
    {
        var values = await ClientIdentifierValuesAsync(institutionId, cancellationToken);
        var next = NextValue(values, MemberPrefix, MemberDigits, excluded);
        return Format(MemberPrefix, MemberDigits, next);
    }

    public async Task<string> NextReferenceNoAsync(Guid institutionId, IReadOnlyCollection<string>? excluded, CancellationToken cancellationToken)
    {
        var values = await ClientIdentifierValuesAsync(institutionId, cancellationToken);
        var next = NextValue(values, ReferencePrefix, ReferenceDigits, excluded);
        return Format(ReferencePrefix, ReferenceDigits, next);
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
        return clients.SelectMany(client => new[] { client.MemberNo, client.ReferenceNo }).ToList();
    }

    public async Task<string> NextSavingsAccountNumberAsync(Guid institutionId, string? excluded, CancellationToken cancellationToken)
    {
        var values = await db.SavingsAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);

        var next = NextValue(values, SavingsAccountPrefix, SavingsAccountDigits, AsExclusions(excluded));
        return Format(SavingsAccountPrefix, SavingsAccountDigits, next);
    }

    public async Task<bool> SavingsAccountNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken)
    {
        return await db.SavingsAccounts.AnyAsync(account => account.InstitutionId == institutionId &&
            account.AccountNumber == value, cancellationToken);
    }

    public async Task<string> NextSavingsProductAccountNumberAsync(Guid institutionId, string? excluded, CancellationToken cancellationToken)
    {
        var values = await db.SavingsProducts
            .AsNoTracking()
            .Where(product => product.InstitutionId == institutionId)
            .Select(product => product.AccountNumber)
            .ToListAsync(cancellationToken);

        var next = NextValue(values, SavingsProductPrefix, SavingsProductDigits, AsExclusions(excluded));
        return Format(SavingsProductPrefix, SavingsProductDigits, next);
    }

    public async Task<bool> SavingsProductAccountNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken)
    {
        return await db.SavingsProducts.AnyAsync(product => product.InstitutionId == institutionId &&
            product.AccountNumber == value, cancellationToken);
    }

    public async Task<string> NextLoanAccountNumberAsync(Guid institutionId, string? excluded, CancellationToken cancellationToken)
    {
        var values = await db.LoanAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);

        var next = NextValue(values, LoanAccountPrefix, LoanAccountDigits, AsExclusions(excluded));
        return Format(LoanAccountPrefix, LoanAccountDigits, next);
    }

    public Task<bool> LoanAccountNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken) =>
        db.LoanAccounts.AnyAsync(account => account.InstitutionId == institutionId &&
            account.AccountNumber == value, cancellationToken);

    private static long NextValue(IEnumerable<string?> values, string prefix, int digits, IReadOnlyCollection<string>? excluded)
    {
        var excludedValues = excluded is null ? null : new HashSet<string>(excluded, StringComparer.Ordinal);
        var max = 0L;
        var limit = Pow10(digits) - 1;
        foreach (var value in values)
        {
            if (string.IsNullOrWhiteSpace(value) || (excludedValues?.Contains(value) ?? false)) continue;
            if (!value.StartsWith(prefix, StringComparison.Ordinal)) continue;
            var suffix = value[prefix.Length..];
            if (suffix.Length != digits || !suffix.All(char.IsDigit)) continue;
            if (long.TryParse(suffix, out var parsed) && parsed > max) max = parsed;
        }
        if (max >= limit)
            throw new InvalidOperationException($"The {prefix} sequence is exhausted.");
        return max + 1;
    }

    private static IReadOnlyCollection<string>? AsExclusions(string? excluded) =>
        excluded is null ? null : new[] { excluded };

    private static string Format(string prefix, int digits, long value) =>
        prefix + value.ToString("D" + digits);

    private static long Pow10(int digits)
    {
        long value = 1;
        for (var index = 0; index < digits; index++) value *= 10;
        return value;
    }
}

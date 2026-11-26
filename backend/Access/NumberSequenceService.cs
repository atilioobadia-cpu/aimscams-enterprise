using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Generates read-only, institution-scoped identifiers from synthetic AIMSCAMS prefixes.
/// Literal identifiers observed in reference systems are never copied.
/// </summary>
public sealed class NumberSequenceService(EnterpriseDbContext db)
{
    public const string MemberPrefix = "9000";
    public const string SavingsAccountPrefix = "90000";
    public const string SavingsProductPrefix = "9200";

    private const int MemberDigits = 6;
    private const int SavingsAccountDigits = 7;
    private const int SavingsProductDigits = 6;

    public async Task<string> NextMemberNoAsync(Guid institutionId, string? excluded, CancellationToken cancellationToken)
    {
        var clients = await db.Clients
            .AsNoTracking()
            .Where(client => client.InstitutionId == institutionId)
            .Select(client => new { client.MemberNo, client.ReferenceNo })
            .ToListAsync(cancellationToken);
        var values = clients.SelectMany(client => new[] { client.MemberNo, client.ReferenceNo });

        var next = NextValue(values, MemberPrefix, MemberDigits, excluded);
        return Format(MemberPrefix, MemberDigits, next);
    }

    public async Task<bool> MemberNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken)
    {
        return await db.Clients.AnyAsync(client => client.InstitutionId == institutionId &&
            (client.MemberNo == value || client.ReferenceNo == value), cancellationToken);
    }

    public async Task<string> NextSavingsAccountNumberAsync(Guid institutionId, string? excluded, CancellationToken cancellationToken)
    {
        var values = await db.SavingsAccounts
            .AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .Select(account => account.AccountNumber)
            .ToListAsync(cancellationToken);

        var next = NextValue(values, SavingsAccountPrefix, SavingsAccountDigits, excluded);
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

        var next = NextValue(values, SavingsProductPrefix, SavingsProductDigits, excluded);
        return Format(SavingsProductPrefix, SavingsProductDigits, next);
    }

    public async Task<bool> SavingsProductAccountNumberExistsAsync(Guid institutionId, string value, CancellationToken cancellationToken)
    {
        return await db.SavingsProducts.AnyAsync(product => product.InstitutionId == institutionId &&
            product.AccountNumber == value, cancellationToken);
    }

    private static long NextValue(IEnumerable<string?> values, string prefix, int digits, string? excluded)
    {
        var max = 0L;
        var limit = Pow10(digits) - 1;
        foreach (var value in values)
        {
            if (string.IsNullOrWhiteSpace(value) || string.Equals(value, excluded, StringComparison.Ordinal)) continue;
            if (!value.StartsWith(prefix, StringComparison.Ordinal)) continue;
            var suffix = value[prefix.Length..];
            if (suffix.Length != digits || !suffix.All(char.IsDigit)) continue;
            if (long.TryParse(suffix, out var parsed) && parsed > max) max = parsed;
        }
        if (max >= limit)
            throw new InvalidOperationException($"The {prefix} sequence is exhausted.");
        return max + 1;
    }

    private static string Format(string prefix, int digits, long value) =>
        prefix + value.ToString("D" + digits);

    private static long Pow10(int digits)
    {
        long value = 1;
        for (var index = 0; index < digits; index++) value *= 10;
        return value;
    }
}

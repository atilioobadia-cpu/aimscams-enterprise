namespace Aimscams.Enterprise.Api.Accounting;

public enum CoaAccountClass
{
    Asset,
    Liability,
    Equity,
    Income,
    Expense
}

/// <summary>
/// Resolves the institution's persisted COA group labels to their accounting
/// class. Existing charts use both canonical and reference-system labels; this
/// keeps validation compatible without rewriting or duplicating chart data.
/// </summary>
public static class CoaGroupTypes
{
    private static readonly IReadOnlyDictionary<CoaAccountClass, string[]> Labels =
        new Dictionary<CoaAccountClass, string[]>
        {
            [CoaAccountClass.Asset] = ["Asset", "Assets"],
            [CoaAccountClass.Liability] = ["Liability", "Liabilities", "Liabilities and Owners Equity"],
            [CoaAccountClass.Equity] = ["Equity", "Capital Account"],
            [CoaAccountClass.Income] = ["Income", "Incomes"],
            [CoaAccountClass.Expense] = ["Expense", "Expenses"]
        };

    private static readonly string[] CanonicalLabels = ["Asset", "Liability", "Equity", "Income", "Expense"];

    public static IReadOnlyCollection<string> For(CoaAccountClass accountClass) => Labels[accountClass];

    public static bool IsSupported(string? label) => TryClassify(label, out _);

    public static bool IsCanonical(string? label) =>
        !string.IsNullOrWhiteSpace(label) && CanonicalLabels.Contains(label.Trim(), StringComparer.Ordinal);

    public static bool Matches(string? label, CoaAccountClass expected) =>
        TryClassify(label, out var actual) && actual == expected;

    public static bool TryClassify(string? label, out CoaAccountClass accountClass)
    {
        var normalized = label?.Trim();
        if (!string.IsNullOrEmpty(normalized))
        {
            foreach (var (candidate, labels) in Labels)
            {
                if (labels.Contains(normalized, StringComparer.OrdinalIgnoreCase))
                {
                    accountClass = candidate;
                    return true;
                }
            }
        }

        accountClass = default;
        return false;
    }
}

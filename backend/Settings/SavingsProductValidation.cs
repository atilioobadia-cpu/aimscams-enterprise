namespace Aimscams.Enterprise.Api.Settings;

internal static class SavingsProductValidation
{
    private static readonly HashSet<string> TransactionTypes = ["Contribution", "PayOut"];
    public static readonly IReadOnlyList<string> SavingsTypes = ["Savings", "Compulsory", "Voluntary", "Fixed Deposit", "Term Deposit"];
    private static readonly HashSet<string> Occurrences = ["FirstTransaction", "EveryTransaction"];
    private static readonly HashSet<string> FeeTypes = ["Percentage", "Fixed"];
    private static readonly HashSet<string> ComponentTypes = ["Expression", "Fixed"];

    private static readonly Dictionary<string, HashSet<string>> ChargeNames = new(StringComparer.Ordinal)
    {
        ["Contribution"] =
        [
            "LOAN MANAGEMENT FEE",
            "INSURANCE",
            "LOAN RESTRUCTURING FEE",
            "LOAN PENALTY"
        ],
        ["PayOut"] = ["LOAN PENALTY"]
    };

    public static void Validate(SavingsProductRequest input)
    {
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 128)
            throw new ArgumentException("Name is required and cannot exceed 128 characters.");
        if (string.IsNullOrWhiteSpace(input.Type) || input.Type.Trim().Length > 32)
            throw new ArgumentException("Type is required and cannot exceed 32 characters.");
        if (!SavingsTypes.Contains(input.Type.Trim(), StringComparer.OrdinalIgnoreCase))
            throw new ArgumentException($"Unsupported savings type: {input.Type}. Allowed: {string.Join(", ", SavingsTypes)}.");
        if (input.Description is { Length: > 512 })
            throw new ArgumentException("Description cannot exceed 512 characters.");
        if (input.Permission is { Length: > 128 })
            throw new ArgumentException("Permission cannot exceed 128 characters.");
        if (input.MinimumBalance < 0 || input.MinimumTransactionAmount < 0 || input.MaximumTransactionAmount < 0)
            throw new ArgumentException("Amounts cannot be negative.");

        if (string.IsNullOrWhiteSpace(input.AccountName) || input.AccountName.Trim().Length > 128)
            throw new ArgumentException("Account name is required and cannot exceed 128 characters.");
        if (string.IsNullOrWhiteSpace(input.GeneralLedgerCode) || input.GeneralLedgerCode.Trim().Length > 64)
            throw new ArgumentException("General ledger code is required and cannot exceed 64 characters.");
        if (input.InterestPayoutAccountName is { Length: > 128 })
            throw new ArgumentException("Interest payout account name cannot exceed 128 characters.");
        if (input.InterestPayoutGeneralLedgerCode is { Length: > 64 })
            throw new ArgumentException("Interest payout general ledger code cannot exceed 64 characters.");

        foreach (var charge in input.Charges ?? [])
        {
            if (!TransactionTypes.Contains(charge.TransactionType))
                throw new ArgumentException($"Unsupported transaction type: {charge.TransactionType}");
            if (!TryGetChargeNames(charge.TransactionType, out var names) || !names.Contains(charge.ChargeName))
                throw new ArgumentException($"Unsupported charge name for {charge.TransactionType}: {charge.ChargeName}");
            if (!Occurrences.Contains(charge.Occurance))
                throw new ArgumentException($"Unsupported occurance: {charge.Occurance}");
            if (!FeeTypes.Contains(charge.ChargeFeeType))
                throw new ArgumentException($"Unsupported charge fee type: {charge.ChargeFeeType}");
            if (!ComponentTypes.Contains(charge.ComponentType))
                throw new ArgumentException($"Unsupported component type: {charge.ComponentType}");
            if (charge.Value is { Length: > 64 })
                throw new ArgumentException("Charge value cannot exceed 64 characters.");
        }
    }

    private static bool TryGetChargeNames(string transactionType, out HashSet<string> names)
    {
        if (ChargeNames.TryGetValue(transactionType, out var configured))
        {
            names = configured;
            return true;
        }
        names = [];
        return false;
    }
}

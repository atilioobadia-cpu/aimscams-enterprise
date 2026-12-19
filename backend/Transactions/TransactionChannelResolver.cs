namespace Aimscams.Enterprise.Api.Transactions;

/// <summary>
/// Centralized, server-side resolution of the transaction origin channel.
/// Channels are NEVER trusted from client input; they are derived from the
/// verified workflow, authenticated user context, payment integration or
/// financial account involved. Unknown origins remain empty (unresolved).
/// </summary>
public sealed class TransactionChannelResolver
{
    // Canonical channel names. These are the only values that may be persisted
    // in FinancialTransaction.Channel. Keep them in sync with any channel
    // configuration / reporting filters.
    public const string Teller = "Teller";
    public const string CashOffice = "Cash Office";
    public const string Bank = "Bank";
    public const string MobileMoney = "Mobile Money";
    public const string Payroll = "Payroll";
    public const string StandingOrder = "Standing Order";
    public const string Automated = "Automated";
    public const string Refund = "Refund";
    public const string BulkImport = "Bulk Import";
    public const string SelfService = "Self-Service";
    public const string InternalTransfer = "Internal Transfer";

    public static readonly IReadOnlyList<string> All = new[]
    {
        Teller, CashOffice, Bank, MobileMoney, Payroll, StandingOrder,
        Automated, Refund, BulkImport, SelfService, InternalTransfer,
    };

    /// <summary>
    /// Resolves the channel from an explicit, trusted workflow identifier.
    /// Returns an empty string when the origin cannot be established.
    /// </summary>
    public static string ResolveFromWorkflow(string? workflow)
    {
        return workflow?.Trim() switch
        {
            "teller" or "teller-cash" => Teller,
            "cash-office" or "cash" => CashOffice,
            "bank" or "bank-transfer" or "bank-deposit" => Bank,
            "mobile-money" or "mobile" => MobileMoney,
            "payroll" or "payroll-deduction" => Payroll,
            "standing-order" or "standing-instruction" => StandingOrder,
            "automated" or "interest-accrual" or "system" => Automated,
            "refund" or "overpayment-refund" => Refund,
            "bulk-import" or "import" => BulkImport,
            "self-service" or "member-self-service" => SelfService,
            "internal-transfer" or "internal" => InternalTransfer,
            _ => "",
        };
    }

    /// <summary>
    /// Validates that a (client-submitted) channel value is one of the
    /// canonical channels. Untrusted/unknown values are rejected (empty).
    /// </summary>
    public static string Validate(string? candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate)) return "";
        var trimmed = candidate.Trim();
        foreach (var allowed in All)
        {
            if (string.Equals(allowed, trimmed, StringComparison.OrdinalIgnoreCase))
                return allowed;
        }
        return "";
    }

    /// <summary>
    /// Resolves the channel for a teller transaction given the authenticated
    /// user context. Returns "Teller" only when a valid teller context exists.
    /// </summary>
    public static string ResolveTeller(bool isAuthenticatedTeller, bool hasActiveTillSession)
    {
        return isAuthenticatedTeller && hasActiveTillSession ? Teller : "";
    }

    /// <summary>
    /// Resolves a channel from a configured cash/bank account mapping.
    /// Uses the account's explicitly configured Channel first; falls back to
    /// Type-based mapping (Cash -> Cash Office, Bank -> Bank) only as a
    /// supporting hint, never as the sole authority.
    /// </summary>
    public static string ResolveFromAccount(string? configuredChannel, string? accountType)
    {
        if (!string.IsNullOrWhiteSpace(configuredChannel))
            return Validate(configuredChannel);
        if (string.Equals(accountType, "Cash", StringComparison.OrdinalIgnoreCase))
            return CashOffice;
        if (string.Equals(accountType, "Bank", StringComparison.OrdinalIgnoreCase))
            return Bank;
        return "";
    }
}
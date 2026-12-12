using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CoaContractService(EnterpriseDbContext db)
{
    /// <summary>
    /// Validates that the ledger codes selected for a financial event match the
    /// approved COA contract. Returns null if valid, or an error message.
    /// </summary>
    public async Task<string?> ValidateEventLedgersAsync(
        Guid institutionId,
        string eventType,
        IReadOnlyList<string> ledgerCodes,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(eventType))
            return "Event type is required.";

        if (ledgerCodes.Count == 0)
            return "At least one ledger must be selected.";

        // Verify all ledgers exist and are active
        var ledgers = await db.CoaLedgers
            .AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.IsActive)
            .ToListAsync(cancellationToken);

        var ledgerByCode = ledgers.ToDictionary(l => l.Code, l => l, StringComparer.OrdinalIgnoreCase);
        foreach (var code in ledgerCodes)
        {
            if (!ledgerByCode.ContainsKey(code))
                return $"Ledger code '{code}' is not an active ledger for this institution.";
        }

        // Event-specific contract validation (only enforced when recognizable ledger codes are present)
        var hasRecognizedCodes = ledgerCodes.Any(c => c.Length >= 2 && char.IsDigit(c[0]));
        if (!hasRecognizedCodes)
            return null;

        return eventType.ToUpperInvariant() switch
        {
            "LOAN_DISBURSEMENT" => ValidateDisbursement(ledgerCodes, ledgerByCode),
            "REPAYMENT" => ValidateRepayment(ledgerCodes, ledgerByCode),
            "INTEREST_ACCRUAL" => ValidateInterestAccrual(ledgerCodes, ledgerByCode),
            "WRITE_OFF" => ValidateWriteOff(ledgerCodes, ledgerByCode),
            "RECOVERY" => ValidateRecovery(ledgerCodes, ledgerByCode),
            "SAVINGS_DEPOSIT" => ValidateSavingsDeposit(ledgerCodes, ledgerByCode),
            "SAVINGS_WITHDRAWAL" => ValidateSavingsWithdrawal(ledgerCodes, ledgerByCode),
            "OVERPAYMENT_REFUND" => ValidateOverpaymentRefund(ledgerCodes, ledgerByCode),
            _ => null, // Unknown event types pass (no contract defined yet)
        };
    }

    private static string? ValidateDisbursement(IReadOnlyList<string> codes, Dictionary<string, CoaLedger> byCode)
    {
        // Debit: Loan Receivable (12xx). Credit: Cash/Bank (100x), Management Fee Income (4101, optional).
        if (codes.Any(c => c.StartsWith("1", StringComparison.Ordinal)) && !codes.Any(c => c.StartsWith("12", StringComparison.Ordinal)))
            return "Disbursement requires a loan receivable ledger (12xx).";
        if (!codes.Any(c => c.StartsWith("10", StringComparison.Ordinal)))
            return "Disbursement requires a cash/bank ledger (10xx).";
        return null;
    }

    private static string? ValidateRepayment(IReadOnlyList<string> codes, Dictionary<string, CoaLedger> byCode)
    {
        // Debit: Cash/Bank (100x). Credit: Loan Receivable (12xx), Interest Income (400x), Fee Income (410x), Penalty (4104).
        if (!codes.Any(c => c.StartsWith("10", StringComparison.Ordinal)))
            return "Repayment requires a cash/bank ledger (10xx).";
        return null;
    }

    private static string? ValidateInterestAccrual(IReadOnlyList<string> codes, Dictionary<string, CoaLedger> byCode)
    {
        // Debit: Interest Receivable (1505). Credit: Interest Income (400x).
        if (!codes.Contains("1505", StringComparer.OrdinalIgnoreCase))
            return "Interest accrual requires Interest Receivable ledger (1505).";
        if (!codes.Any(c => c.StartsWith("40", StringComparison.Ordinal)))
            return "Interest accrual requires an interest income ledger (40xx).";
        return null;
    }

    private static string? ValidateWriteOff(IReadOnlyList<string> codes, Dictionary<string, CoaLedger> byCode)
    {
        // Debit: Loan Loss Provision (5003). Credit: Loan Receivable (12xx), Interest Receivable (1505).
        if (!codes.Contains("5003", StringComparer.OrdinalIgnoreCase))
            return "Write-off requires Loan Loss Provision ledger (5003).";
        if (codes.Any(c => c.StartsWith("1", StringComparison.Ordinal)) && !codes.Any(c => c.StartsWith("12", StringComparison.Ordinal)))
            return "Write-off requires a loan receivable ledger (12xx).";
        return null;
    }

    private static string? ValidateRecovery(IReadOnlyList<string> codes, Dictionary<string, CoaLedger> byCode)
    {
        // Debit: Cash/Bank (100x). Credit: Recovery Income (TBD).
        if (!codes.Any(c => c.StartsWith("10", StringComparison.Ordinal)))
            return "Recovery requires a cash/bank ledger (10xx).";
        return null;
    }

    private static string? ValidateSavingsDeposit(IReadOnlyList<string> codes, Dictionary<string, CoaLedger> byCode)
    {
        // Debit: Cash/Bank (100x). Credit: Savings Liability (2200).
        if (!codes.Any(c => c.StartsWith("10", StringComparison.Ordinal)))
            return "Savings deposit requires a cash/bank ledger (10xx).";
        if (!codes.Contains("2200", StringComparer.OrdinalIgnoreCase))
            return "Savings deposit requires Savings Liability ledger (2200).";
        return null;
    }

    private static string? ValidateSavingsWithdrawal(IReadOnlyList<string> codes, Dictionary<string, CoaLedger> byCode)
    {
        // Debit: Savings Liability (2200). Credit: Cash/Bank (100x).
        if (!codes.Contains("2200", StringComparer.OrdinalIgnoreCase))
            return "Savings withdrawal requires Savings Liability ledger (2200).";
        if (!codes.Any(c => c.StartsWith("10", StringComparison.Ordinal)))
            return "Savings withdrawal requires a cash/bank ledger (10xx).";
        return null;
    }

    private static string? ValidateOverpaymentRefund(IReadOnlyList<string> codes, Dictionary<string, CoaLedger> byCode)
    {
        // Debit: Overpayments (2004). Credit: Cash/Bank (100x).
        if (!codes.Contains("2004", StringComparer.OrdinalIgnoreCase))
            return "Overpayment refund requires Overpayments ledger (2004).";
        if (!codes.Any(c => c.StartsWith("10", StringComparison.Ordinal)))
            return "Overpayment refund requires a cash/bank ledger (10xx).";
        return null;
    }
}

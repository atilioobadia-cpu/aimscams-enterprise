using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CoaContractService(EnterpriseDbContext db)
{
    private sealed record LedgerRole(string Side, string Prefix, string GroupType);

    private static readonly IReadOnlyDictionary<string, IReadOnlyDictionary<string, LedgerRole>> EventRules =
        new Dictionary<string, IReadOnlyDictionary<string, LedgerRole>>(StringComparer.OrdinalIgnoreCase)
        {
            ["LOAN_DISBURSEMENT"] = Roles(
                ("Principal", "Debit", "12", "Asset"),
                ("Cash", "Credit", "10", "Asset"),
                ("ManagementFee", "Credit", "41", "Income")),
            ["REPAYMENT"] = Roles(
                ("Cash", "Debit", "10", "Asset"),
                ("Principal", "Credit", "12", "Asset"),
                ("InterestReceivable", "Credit", "1505", "Asset"),
                ("Interest", "Credit", "40", "Income"),
                ("Charges", "Credit", "41", "Income"),
                ("Penalties", "Credit", "4104", "Income")),
            ["INTEREST_ACCRUAL"] = Roles(
                ("InterestReceivable", "Debit", "1505", "Asset"),
                ("Interest", "Credit", "40", "Income")),
            ["INTEREST_SUSPENSE"] = Roles(
                ("Interest", "Debit", "40", "Income"),
                ("InterestReceivable", "Credit", "1505", "Asset")),
            ["INTEREST_RESTORE"] = Roles(
                ("InterestReceivable", "Debit", "1505", "Asset"),
                ("Interest", "Credit", "40", "Income")),
            ["WRITE_OFF"] = Roles(
                ("ProvisionLiability", "Debit", "2", "Liability"),
                ("ProvisionExpense", "Debit", "5", "Expense"),
                ("WriteOffPrincipal", "Credit", "12", "Asset")),
            ["RECOVERY"] = Roles(
                ("Cash", "Debit", "10", "Asset"),
                ("RecoveryIncome", "Credit", "4", "Income")),
            ["PROVISION"] = Roles(
                ("ProvisionExpense", "Debit", "5", "Expense"),
                ("ProvisionLiability", "Credit", "2", "Liability")),
            ["PROVISION_RELEASE"] = Roles(
                ("ProvisionLiability", "Debit", "2", "Liability"),
                ("ProvisionIncome", "Credit", "4", "Income")),
            ["SAVINGS_DEPOSIT"] = Roles(
                ("Cash", "Debit", "10", "Asset"),
                ("Savings", "Credit", "22", "Liability")),
            ["SAVINGS_WITHDRAWAL"] = Roles(
                ("Savings", "Debit", "22", "Liability"),
                ("Cash", "Credit", "10", "Asset")),
            ["OVERPAYMENT_REFUND"] = Roles(
                ("Overpayment", "Debit", "2004", "Liability"),
                ("Cash", "Credit", "10", "Asset"))
        };

    /// <summary>
    /// Checks each posted line against the approved event/component contract,
    /// including its debit/credit direction and the selected active ledger's
    /// COA group type. The institution's existing ledger IDs remain authoritative.
    /// </summary>
    public async Task<string?> ValidateEventPostingAsync(
        Guid institutionId,
        string eventType,
        IReadOnlyList<PostingLineInput> lines,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(eventType)) return "Event type is required.";
        if (lines.Count < 2) return "A balanced journal needs at least two posting lines.";
        if (!EventRules.TryGetValue(eventType.Trim(), out var rules))
            return $"No COA contract is defined for event type '{eventType}'.";
        if (lines.Select(line => line.LedgerId).Distinct().Count() != lines.Count)
            return "A ledger cannot appear more than once in a journal.";
        var debitTotal = lines.Sum(line => (decimal)line.DebitMinorUnits);
        var creditTotal = lines.Sum(line => (decimal)line.CreditMinorUnits);
        if (debitTotal <= 0 || creditTotal <= 0 || debitTotal != creditTotal)
            return "Debit and credit totals must balance.";

        var ledgerIds = lines.Select(line => line.LedgerId).Distinct().ToArray();
        var ledgerRows = await (
            from ledger in db.CoaLedgers.AsNoTracking()
            join coaGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals coaGroup.Id
            where ledger.InstitutionId == institutionId && ledger.IsActive &&
                coaGroup.InstitutionId == institutionId && coaGroup.IsActive && ledgerIds.Contains(ledger.Id)
            select new { Ledger = ledger, coaGroup.GroupType }).ToListAsync(cancellationToken);

        if (ledgerRows.Count != ledgerIds.Length)
            return "Every posting line must use an active ledger in an active group from this institution.";

        var byId = ledgerRows.ToDictionary(row => row.Ledger.Id);
        foreach (var line in lines)
        {
            if (line.DebitMinorUnits < 0 || line.CreditMinorUnits < 0 ||
                (line.DebitMinorUnits == 0) == (line.CreditMinorUnits == 0))
                return "Each posting line must carry a positive amount on exactly one side.";

            var component = line.Component?.Trim();
            if (string.IsNullOrWhiteSpace(component) || !rules.TryGetValue(component, out var role))
                return $"Component '{line.Component ?? "(missing)"}' is not supported for event type '{eventType}'.";

            var row = byId[line.LedgerId];
            var ledger = row.Ledger;
            if (string.IsNullOrWhiteSpace(ledger.Code) || ledger.Code.Any(character => !char.IsDigit(character)))
                return "The selected ledger has a non-numeric COA code and cannot satisfy the event contract.";

            var isDebit = line.DebitMinorUnits > 0;
            if (!string.Equals(role.Side, isDebit ? "Debit" : "Credit", StringComparison.Ordinal))
                return $"{component} must be posted on the {role.Side.ToLowerInvariant()} side for {eventType}.";

            var codeMatches = role.Prefix.Length >= 4
                ? string.Equals(ledger.Code, role.Prefix, StringComparison.OrdinalIgnoreCase)
                : ledger.Code.StartsWith(role.Prefix, StringComparison.OrdinalIgnoreCase);
            if (!codeMatches || !string.Equals(row.GroupType, role.GroupType, StringComparison.OrdinalIgnoreCase))
                return $"{component} must use an active {role.GroupType.ToLowerInvariant()} ledger matching the approved {role.Prefix} COA mapping.";
        }

        return null;
    }

    private static IReadOnlyDictionary<string, LedgerRole> Roles(
        params (string Component, string Side, string Prefix, string GroupType)[] values) =>
        values.ToDictionary(
            value => value.Component,
            value => new LedgerRole(value.Side, value.Prefix, value.GroupType),
            StringComparer.OrdinalIgnoreCase);
}

using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record CoaEligibleLedger(Guid Id, string Code, string Name, bool IsActive);

public sealed class CoaContractService(EnterpriseDbContext db)
{
    private sealed record LedgerRole(string Side, string Prefix, CoaAccountClass AccountClass);

    private static readonly IReadOnlyDictionary<string, IReadOnlyDictionary<string, LedgerRole>> EventRules =
        new Dictionary<string, IReadOnlyDictionary<string, LedgerRole>>(StringComparer.OrdinalIgnoreCase)
        {
            ["LOAN_DISBURSEMENT"] = Roles(
                ("Principal", "Debit", "12", CoaAccountClass.Asset),
                ("Cash", "Credit", "10", CoaAccountClass.Asset),
                ("ManagementFee", "Credit", "41", CoaAccountClass.Income),
                ("Charges", "Credit", "41", CoaAccountClass.Income)),
            ["REPAYMENT"] = Roles(
                ("Cash", "Debit", "10", CoaAccountClass.Asset),
                ("Savings", "Debit", "22", CoaAccountClass.Liability),
                ("Principal", "Credit", "12", CoaAccountClass.Asset),
                ("InterestReceivable", "Credit", "1505", CoaAccountClass.Asset),
                ("Interest", "Credit", "40", CoaAccountClass.Income),
                ("Charges", "Credit", "41", CoaAccountClass.Income),
                ("Penalties", "Credit", "4104", CoaAccountClass.Income),
                ("Overpayment", "Credit", "2004", CoaAccountClass.Liability)),
            ["INTEREST_ACCRUAL"] = Roles(
                ("InterestReceivable", "Debit", "1505", CoaAccountClass.Asset),
                ("Interest", "Credit", "40", CoaAccountClass.Income)),
            ["INTEREST_SUSPENSE"] = Roles(
                ("Interest", "Debit", "40", CoaAccountClass.Income),
                ("InterestReceivable", "Credit", "1505", CoaAccountClass.Asset)),
            ["INTEREST_RESTORE"] = Roles(
                ("InterestReceivable", "Debit", "1505", CoaAccountClass.Asset),
                ("Interest", "Credit", "40", CoaAccountClass.Income)),
            ["WRITE_OFF"] = Roles(
                ("ProvisionLiability", "Debit", "2", CoaAccountClass.Liability),
                ("ProvisionExpense", "Debit", "5", CoaAccountClass.Expense),
                ("WriteOffPrincipal", "Credit", "12", CoaAccountClass.Asset)),
            ["RECOVERY"] = Roles(
                ("Cash", "Debit", "10", CoaAccountClass.Asset),
                ("RecoveryIncome", "Credit", "4", CoaAccountClass.Income)),
            ["PROVISION"] = Roles(
                ("ProvisionExpense", "Debit", "5", CoaAccountClass.Expense),
                ("ProvisionLiability", "Credit", "2", CoaAccountClass.Liability)),
            ["PROVISION_RELEASE"] = Roles(
                ("ProvisionLiability", "Debit", "2", CoaAccountClass.Liability),
                ("ProvisionIncome", "Credit", "4", CoaAccountClass.Income)),
            ["SAVINGS_DEPOSIT"] = Roles(
                ("Cash", "Debit", "10", CoaAccountClass.Asset),
                ("Savings", "Credit", "22", CoaAccountClass.Liability)),
            ["SAVINGS_WITHDRAWAL"] = Roles(
                ("Savings", "Debit", "22", CoaAccountClass.Liability),
                ("Cash", "Credit", "10", CoaAccountClass.Asset)),
            ["OVERPAYMENT_REFUND"] = Roles(
                ("Overpayment", "Debit", "2004", CoaAccountClass.Liability),
                ("Cash", "Credit", "10", CoaAccountClass.Asset))
        };

    private static readonly IReadOnlyDictionary<string, IReadOnlyDictionary<string, IReadOnlySet<string>>> ExactLedgerCodes =
        new Dictionary<string, IReadOnlyDictionary<string, IReadOnlySet<string>>>(StringComparer.OrdinalIgnoreCase)
        {
            ["LOAN_DISBURSEMENT"] = Exact(
                ("Principal", ["1201", "1202", "1203", "1204", "1205"]),
                ("ManagementFee", ["4101"])),
            ["REPAYMENT"] = Exact(
                ("Principal", ["1201", "1202", "1203", "1204", "1205"])),
            ["WRITE_OFF"] = Exact(
                ("WriteOffPrincipal", ["1201", "1202", "1203", "1204", "1205"]))
        };

    private static readonly IReadOnlyDictionary<string, string[]> RequiredComponents =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["LOAN_DISBURSEMENT"] = ["Principal", "Cash"],
            ["INTEREST_ACCRUAL"] = ["InterestReceivable", "Interest"],
            ["INTEREST_SUSPENSE"] = ["Interest", "InterestReceivable"],
            ["INTEREST_RESTORE"] = ["InterestReceivable", "Interest"],
            ["RECOVERY"] = ["Cash", "RecoveryIncome"],
            ["PROVISION"] = ["ProvisionExpense", "ProvisionLiability"],
            ["PROVISION_RELEASE"] = ["ProvisionLiability", "ProvisionIncome"],
            ["SAVINGS_DEPOSIT"] = ["Cash", "Savings"],
            ["SAVINGS_WITHDRAWAL"] = ["Savings", "Cash"],
            ["OVERPAYMENT_REFUND"] = ["Overpayment", "Cash"]
        };

    public async Task<IReadOnlyList<CoaEligibleLedger>> ListEligibleLedgersAsync(
        Guid institutionId, string eventType, string component, CancellationToken cancellationToken)
    {
        if (!EventRules.TryGetValue(eventType.Trim(), out var rules) ||
            !rules.TryGetValue(component.Trim(), out var role))
            return [];

        var exactCodes = ExactLedgerCodes.TryGetValue(eventType.Trim(), out var exactComponents) &&
            exactComponents.TryGetValue(component.Trim(), out var allowedCodes)
                ? allowedCodes
                : null;
        var rows = await (from ledger in db.CoaLedgers.AsNoTracking()
                          join coaGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals coaGroup.Id
                          where ledger.InstitutionId == institutionId && ledger.IsActive &&
                              coaGroup.InstitutionId == institutionId && coaGroup.IsActive
                          select new { ledger.Id, ledger.Code, ledger.Name, coaGroup.GroupType })
            .ToListAsync(cancellationToken);

        return rows.Where(row =>
                !string.IsNullOrWhiteSpace(row.Code) &&
                (exactCodes is not null
                    ? exactCodes.Contains(row.Code.Trim())
                    : role.Prefix.Length >= 4
                        ? string.Equals(row.Code.Trim(), role.Prefix, StringComparison.OrdinalIgnoreCase)
                        : row.Code.Trim().StartsWith(role.Prefix, StringComparison.OrdinalIgnoreCase)) &&
                CoaGroupTypes.Matches(row.GroupType, role.AccountClass))
            .OrderBy(row => row.Code)
            .ThenBy(row => row.Name)
            .Select(row => new CoaEligibleLedger(row.Id, row.Code, row.Name, true))
            .ToArray();
    }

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
        if (RequiredComponents.TryGetValue(eventType.Trim(), out var requiredComponents))
        {
            var suppliedComponents = lines.Select(line => line.Component?.Trim())
                .Where(component => !string.IsNullOrWhiteSpace(component))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            var missingComponent = requiredComponents.FirstOrDefault(component => !suppliedComponents.Contains(component));
            if (missingComponent is not null)
                return $"The {eventType} journal is missing its required {missingComponent} component.";
        }
        else if (string.Equals(eventType.Trim(), "REPAYMENT", StringComparison.OrdinalIgnoreCase))
        {
            var suppliedComponents = lines.Select(line => line.Component?.Trim())
                .Where(component => !string.IsNullOrWhiteSpace(component))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            var hasCashFunding = suppliedComponents.Contains("Cash");
            var hasSavingsFunding = suppliedComponents.Contains("Savings");
            if (hasCashFunding == hasSavingsFunding ||
                !new[] { "Principal", "InterestReceivable", "Interest", "Charges", "Penalties" }
                    .Any(suppliedComponents.Contains) && !suppliedComponents.Contains("Overpayment"))
                return "A repayment journal requires exactly one cash or savings funding line and an allocated repayment component.";
        }
        else if (string.Equals(eventType.Trim(), "WRITE_OFF", StringComparison.OrdinalIgnoreCase))
        {
            var suppliedComponents = lines.Select(line => line.Component?.Trim())
                .Where(component => !string.IsNullOrWhiteSpace(component))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            if (!suppliedComponents.Contains("WriteOffPrincipal") ||
                !suppliedComponents.Contains("ProvisionLiability") && !suppliedComponents.Contains("ProvisionExpense"))
                return "A write-off journal requires principal reduction and a provision or loss-expense component.";
        }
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

            var codeMatches = ExactLedgerCodes.TryGetValue(eventType.Trim(), out var exactComponents) &&
                exactComponents.TryGetValue(component, out var allowedCodes)
                    ? allowedCodes.Contains(ledger.Code.Trim())
                    : role.Prefix.Length >= 4
                        ? string.Equals(ledger.Code.Trim(), role.Prefix, StringComparison.OrdinalIgnoreCase)
                        : ledger.Code.Trim().StartsWith(role.Prefix, StringComparison.OrdinalIgnoreCase);
            if (!codeMatches || !CoaGroupTypes.Matches(row.GroupType, role.AccountClass))
                return $"{component} must use an active {role.AccountClass.ToString().ToLowerInvariant()} ledger matching the approved {role.Prefix} COA mapping.";
        }

        return null;
    }

    private static IReadOnlyDictionary<string, IReadOnlySet<string>> Exact(
        params (string Component, string[] Codes)[] values) =>
        values.ToDictionary(
            value => value.Component,
            value => (IReadOnlySet<string>)new HashSet<string>(value.Codes, StringComparer.OrdinalIgnoreCase),
            StringComparer.OrdinalIgnoreCase);

    private static IReadOnlyDictionary<string, LedgerRole> Roles(
        params (string Component, string Side, string Prefix, CoaAccountClass AccountClass)[] values) =>
        values.ToDictionary(
            value => value.Component,
            value => new LedgerRole(value.Side, value.Prefix, value.AccountClass),
            StringComparer.OrdinalIgnoreCase);
}

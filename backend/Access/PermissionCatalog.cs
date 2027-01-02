using System.Text.RegularExpressions;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Canonical catalog of permission codes recognized across API authorization
/// policies and role management. Rejects unknown/fabricated permission strings
/// while permitting well-formed field-level permission codes.
/// </summary>
public static partial class PermissionCatalog
{
    public static readonly IReadOnlySet<string> KnownPermissions = new HashSet<string>(StringComparer.Ordinal)
    {
        "accounting.edit",
        "accounting.entries.create",
        "accounting.rows",
        "accounting.view",
        "clients.create",
        "clients.delete",
        "clients.edit",
        "clients.view",
        "dashboard.members.view",
        "dashboard.view",
        "imports.approve",
        "imports.create",
        "imports.delete",
        "imports.edit",
        "imports.execute",
        "imports.view",
        "loans.approve",
        "loans.create",
        "loans.delete",
        "loans.disburse",
        "loans.edit",
        "loans.repay",
        "loans.view",
        "loans.writeoff.approve",
        "messages.edit",
        "messages.view",
        "reports.delete",
        "reports.download",
        "reports.edit",
        "reports.view",
        "requests.view",
        "savings.create",
        "savings.delete",
        "savings.edit",
        "savings.view",
        "settings.accounting.approve",
        "settings.accounting.delete",
        "settings.accounting.edit",
        "settings.accounting.view",
        "settings.autodebit.edit",
        "settings.autodebit.view",
        "settings.branch.create",
        "settings.branch.delete",
        "settings.branch.edit",
        "settings.branch.view",
        "settings.organisation.edit",
        "settings.organisation.view",
        "settings.policy.approve",
        "settings.policy.delete",
        "settings.policy.edit",
        "settings.policy.view",
        "settings.product.approve",
        "settings.product.create",
        "settings.product.delete",
        "settings.product.edit",
        "settings.product.view",
        "settings.regulatory.edit",
        "settings.regulatory.verify",
        "settings.regulatory.view",
        "settings.role.create",
        "settings.role.delete",
        "settings.role.edit",
        "settings.role.view",
        "settings.service.delete",
        "settings.service.edit",
        "settings.service.view",
        "settings.user.approve",
        "settings.user.create",
        "settings.user.delete",
        "settings.user.edit",
        "settings.user.view",
        "shares.create",
        "shares.edit",
        "shares.view",
        "transactions.approve",
        "transactions.create",
        "transactions.delete",
        "transactions.edit",
        "transactions.online.admin",
        "transactions.reversal.approve",
        "transactions.reverse",
        "transactions.teller",
        "transactions.teller.revert",
        "transactions.view",
    };

    [GeneratedRegex(@"^field:(\*|[a-zA-Z0-9._-]{1,64}):(read|write|approve|\*)$", RegexOptions.CultureInvariant)]
    private static partial Regex FieldPermissionRegex();

    public static bool IsValid(string? permission)
    {
        if (string.IsNullOrWhiteSpace(permission))
            return false;

        var trimmed = permission.Trim();
        return KnownPermissions.Contains(trimmed) || FieldPermissionRegex().IsMatch(trimmed);
    }

    public static IReadOnlyList<string> ValidateAndNormalize(IEnumerable<string>? permissions)
    {
        if (permissions is null)
            return [];

        var result = new List<string>();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var raw in permissions)
        {
            var trimmed = raw?.Trim() ?? "";
            if (!IsValid(trimmed))
                throw new ArgumentException($"Unknown permission '{trimmed}'.");

            if (seen.Add(trimmed))
                result.Add(trimmed);
        }
        return result;
    }
}

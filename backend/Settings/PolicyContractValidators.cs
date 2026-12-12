using System.Text.Json;

namespace Aimscams.Enterprise.Api.Settings;

public sealed record CreditProductPolicyValues(
    string Code,
    string Name,
    string Status,
    string? Description,
    string? ContentJson);

public static class CreditProductPolicyContractValidator
{
    private static readonly HashSet<string> AllowedStatuses =
        ["Draft", "Approved", "Active", "Inactive"];

    public static CreditProductPolicyValues Normalize(CreditProductPolicyInput input)
    {
        var code = input.Code?.Trim().ToUpperInvariant() ?? "";
        var name = input.Name?.Trim() ?? "";
        var status = input.Status?.Trim() ?? "Draft";
        var description = input.Description?.Trim();

        if (code.Length is 0 or > 64)
            throw new ArgumentException("Enter a policy code up to 64 characters.");
        if (name.Length is 0 or > 128)
            throw new ArgumentException("Enter a policy name up to 128 characters.");
        if (description?.Length > 512)
            throw new ArgumentException("Policy description cannot exceed 512 characters.");
        if (!AllowedStatuses.Contains(status))
            throw new ArgumentException("Select a valid policy status.");

        string? contentJson = null;
        if (input.Content is { ValueKind: not JsonValueKind.Null } content)
        {
            if (content.ValueKind != JsonValueKind.Object)
                throw new ArgumentException("Credit policy configuration must be a JSON object.");

            if (status is "Active" or "Approved" && !content.EnumerateObject().Any())
                throw new ArgumentException("Add credit policy configuration before approving or activating it.");

            contentJson = content.GetRawText();
        }
        else if (status is "Active" or "Approved")
        {
            throw new ArgumentException("Add credit policy configuration before approving or activating it.");
        }

        return new CreditProductPolicyValues(code, name, status, description, contentJson);
    }
}

public static class MembershipPolicyContractValidator
{
    private static readonly HashSet<string> AllowedStatuses =
        ["Active", "Approved", "Draft", "Inactive"];

    public static void Validate(
        MembershipPolicyInput input,
        int currentMinKin = 1,
        int currentMaxKin = 2,
        int currentDormantDays = 365)
    {
        var name = input.Name?.Trim() ?? "";
        var status = input.Status?.Trim();
        var code = string.IsNullOrWhiteSpace(input.Code)
            ? string.Join('-', name.Split(' ', StringSplitOptions.RemoveEmptyEntries)).ToUpperInvariant()
            : input.Code.Trim().ToUpperInvariant();

        if (name.Length is 0 or > 128 || code.Length is 0 or > 64)
            throw new ArgumentException("Enter a policy name and code within their allowed lengths.");
        if (input.Description?.Length > 512)
            throw new ArgumentException("Policy description cannot exceed 512 characters.");
        if (status is null || !AllowedStatuses.Contains(status))
            throw new ArgumentException("Select a valid policy status.");
        if (input.MemberType is not (null or "Individual" or "Group"))
            throw new ArgumentException("Select a valid member type.");
        if (input.VerificationType?.Length > 64)
            throw new ArgumentException("Verification type cannot exceed 64 characters.");

        var minKin = input.MinNextOfKin ?? currentMinKin;
        var maxKin = input.MaxNextOfKin ?? currentMaxKin;
        var dormantDays = input.DormantDays ?? currentDormantDays;
        if (minKin is < 0 or > 20)
            throw new ArgumentException("Minimum next of kin must be between 0 and 20.");
        if (maxKin is < 0 or > 20)
            throw new ArgumentException("Maximum next of kin must be between 0 and 20.");
        if (minKin > maxKin)
            throw new ArgumentException("Minimum next of kin cannot exceed maximum next of kin.");
        if (dormantDays is < 0 or > 36500)
            throw new ArgumentException("Dormant days must be between 0 and 36500.");
    }
}

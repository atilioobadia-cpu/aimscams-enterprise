using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed record CreditProductPolicyValues(
    string Code,
    string Name,
    string Status,
    string? Description,
    string? ContentJson);

public sealed record CreditProductStageAssignment(string? RoleName, string? AssigneeEmail);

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

            if (status is "Active" or "Approved")
            {
                if (!content.EnumerateObject().Any())
                    throw new ArgumentException("Add credit policy configuration before approving or activating it.");
                ValidateOperationalConfiguration(content);
            }

            contentJson = content.GetRawText();
        }
        else if (status is "Active" or "Approved")
        {
            throw new ArgumentException("Add credit policy configuration before approving or activating it.");
        }

        return new CreditProductPolicyValues(code, name, status, description, contentJson);
    }

    private static void ValidateOperationalConfiguration(JsonElement content)
    {
        var required = new (string Label, string[] Paths, JsonValueKind Kind)[]
        {
            ("Minimum Loan Amount", ["terms.minimumLoanAmount", "minimumLoanAmount", "terms.minLoanAmount"], JsonValueKind.Number),
            ("Maximum Loan Amount", ["terms.maximumLoanAmount", "maximumLoanAmount", "terms.maxLoanAmount"], JsonValueKind.Number),
            ("Tenure Period", ["terms.tenurePeriod", "tenurePeriod"], JsonValueKind.String),
            ("Minimum Tenure", ["terms.minimumTenure", "minimumTenure", "terms.minTenure"], JsonValueKind.Number),
            ("Maximum Tenure", ["terms.maximumTenure", "maximumTenure", "terms.maxTenure"], JsonValueKind.Number),
            ("Interest Rate", ["interest.interestRate", "interestRate"], JsonValueKind.Number),
            ("Interest Rate Calculation Method", ["interest.interestRateCalculationMethod", "interestRateCalculationMethod"], JsonValueKind.String),
            ("Interest Period Type", ["interest.periodType", "periodType", "interest.interestRatePeriod", "interestRatePeriod"], JsonValueKind.String),
            ("Income Configure Type", ["income.configureType", "configureType"], JsonValueKind.String),
            ("Accrual Interest Calculation Term", ["income.accrualInterestCalculationTerm", "accrualInterestCalculationTerm"], JsonValueKind.String),
        };

        var values = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var (label, paths, expectedKind) in required)
        {
            if (!TryReadAnyPath(content, paths, out var value) || !HasRequiredValue(value, expectedKind))
                throw new ArgumentException($"{label} is required before approving or activating a credit policy.");
            values[label] = value;
        }

        var minAmount = ReadNumber(values["Minimum Loan Amount"]);
        var maxAmount = ReadNumber(values["Maximum Loan Amount"]);
        if (minAmount > maxAmount)
            throw new ArgumentException("Minimum loan amount cannot exceed maximum loan amount.");

        var minTenure = ReadNumber(values["Minimum Tenure"]);
        var maxTenure = ReadNumber(values["Maximum Tenure"]);
        if (minTenure > maxTenure)
            throw new ArgumentException("Minimum tenure cannot exceed maximum tenure.");

        if (minAmount < 0 || maxAmount < 0 || minTenure < 0 || maxTenure < 0 ||
            ReadNumber(values["Interest Rate"]) < 0)
            throw new ArgumentException("Loan amounts, tenure and interest rate cannot be negative.");

        ValidateLoanStages(content);
        ValidateAccountingMappings(content);
        ValidateConditionalTerms(content);
    }


    private static readonly string[] RequiredLoanStages =
    [
        "Application", "KYC & Documentation", "Guarantor & Collateral",
        "Eligibility & Credit Verification", "Sanctions & Approval"
    ];

    private static readonly string[] AllowedLoanStages =
    [
        .. RequiredLoanStages, "Fee & Payments", "Disbursement"
    ];

    private static readonly string[] RequiredAccountingMappings =
    [
        "Loan Portfolio Account", "Accrued Account", "Income From Interest",
        "Expenses Losses Written Off", "Overpayment Account", "Loan Suspense Account"
    ];

    // Staff Loan displays this additional mapping in the reference system. It is
    // allowed as product-specific configuration but is never required globally.
    private static readonly string[] AllowedAccountingMappings =
    [
        .. RequiredAccountingMappings, "Income from write off"
    ];

    public static IReadOnlyList<string> GetAccountingLedgerCodes(string? contentJson)
    {
        if (string.IsNullOrWhiteSpace(contentJson)) return [];
        using var document = JsonDocument.Parse(contentJson);
        if (!TryReadAnyPath(document.RootElement,
                ["accountingSetting.rows", "accountingSettings.rows", "accounting.rows", "accountingSetting", "accountingSettings", "accounting"],
                out var mappings) || mappings.ValueKind != JsonValueKind.Array)
            return [];
        var codes = new List<string>();
        foreach (var mapping in mappings.EnumerateArray())
        {
            if (mapping.ValueKind == JsonValueKind.Object &&
                TryGetProperty(mapping, "accounts", out var account) &&
                account.ValueKind == JsonValueKind.String &&
                !string.IsNullOrWhiteSpace(account.GetString()))
                codes.Add(account.GetString()!.Trim());
        }
        return codes.Distinct(StringComparer.Ordinal).ToArray();
    }

    public static async Task<string?> ValidateInstitutionReferencesAsync(
        EnterpriseDbContext db,
        Guid institutionId,
        string? contentJson,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(contentJson)) return null;
        using var document = JsonDocument.Parse(contentJson);
        var content = document.RootElement;
        var ledgerCodes = GetAccountingLedgerCodes(contentJson);
        if (ledgerCodes.Count > 0)
        {
            var ledgerCounts = await db.CoaLedgers.AsNoTracking()
                .Where(ledger => ledger.InstitutionId == institutionId && ledger.IsActive && ledgerCodes.Contains(ledger.Code))
                .GroupBy(ledger => ledger.Code)
                .Select(group => new { Code = group.Key, Count = group.Count() })
                .ToListAsync(cancellationToken);
            var invalidCode = ledgerCodes.FirstOrDefault(code =>
                ledgerCounts.Count(item => string.Equals(item.Code, code, StringComparison.Ordinal)) != 1);
            if (invalidCode is not null)
                return "Every accounting mapping must select exactly one active ledger belonging to this institution.";
        }

        if (!TryReadAnyPath(content,
                ["loanStages.rows", "stages.rows", "loanStages", "stages"], out var stages) ||
            stages.ValueKind != JsonValueKind.Array)
            return null;

        var assignments = stages.EnumerateArray()
            .Where(stage => stage.ValueKind == JsonValueKind.Object)
            .Select(stage => new CreditProductStageAssignment(
                ReadOptionalText(stage, "defaultRole"), ReadOptionalText(stage, "defaultAssignee")))
            .ToArray();
        var roleNames = assignments.Where(item => item.RoleName is not null)
            .Select(item => item.RoleName!).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        if (roleNames.Length > 0)
        {
            var normalizedNames = roleNames.Select(name => name.ToUpperInvariant()).ToArray();
            var existingRoles = await db.Roles.AsNoTracking()
                .Where(role => role.Name != null && normalizedNames.Contains(role.Name.ToUpper()))
                .Select(role => role.Name!)
                .ToListAsync(cancellationToken);
            if (roleNames.Any(name => !existingRoles.Contains(name, StringComparer.OrdinalIgnoreCase)))
                return "Loan stage roles must be selected from configured system roles.";
        }

        var assigneeEmails = assignments.Where(item => item.AssigneeEmail is not null)
            .Select(item => item.AssigneeEmail!.ToUpperInvariant())
            .Distinct(StringComparer.Ordinal).ToArray();
        if (assigneeEmails.Length > 0)
        {
            var existingEmails = await db.Users.AsNoTracking()
                .Where(staff => staff.InstitutionId == institutionId && !staff.IsDisabled &&
                                staff.NormalizedEmail != null && assigneeEmails.Contains(staff.NormalizedEmail))
                .Select(staff => staff.NormalizedEmail!)
                .ToListAsync(cancellationToken);
            if (assigneeEmails.Any(email => !existingEmails.Contains(email, StringComparer.Ordinal)))
                return "Loan stage assignees must be active users belonging to this institution.";
        }

        return null;
    }

    private static void ValidateLoanStages(JsonElement content)
    {
        if (!TryReadAnyPath(content, ["loanStages.rows", "stages.rows", "loanStages", "stages"], out var stages) ||
            stages.ValueKind != JsonValueKind.Array)
            throw new ArgumentException("Add the required Application, KYC, Guarantor, Eligibility and Approval stages before approving or activating a credit policy.");

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var stage in stages.EnumerateArray())
        {
            if (stage.ValueKind != JsonValueKind.Object ||
                !TryGetProperty(stage, "loanStage", out var nameValue) ||
                nameValue.ValueKind != JsonValueKind.String ||
                string.IsNullOrWhiteSpace(nameValue.GetString()))
                throw new ArgumentException("Each loan stage must have a stage name.");
            var name = nameValue.GetString()!.Trim();
            ValidateOptionalBoolean(stage, "cppRequiredApproval");
            ValidateOptionalText(stage, "defaultRole");
            ValidateOptionalText(stage, "defaultAssignee");
            ValidateOptionalText(stage, "description");
            if (!AllowedLoanStages.Contains(name, StringComparer.OrdinalIgnoreCase))
                throw new ArgumentException($"Loan stage '{name}' is not in the supported stage set.");
            if (!seen.Add(name))
                throw new ArgumentException($"Loan stage '{name}' is duplicated.");
            if (string.Equals(name, "Application", StringComparison.OrdinalIgnoreCase) &&
                (!TryGetProperty(stage, "defaultRole", out var role) ||
                 role.ValueKind != JsonValueKind.String ||
                 string.IsNullOrWhiteSpace(role.GetString())))
                throw new ArgumentException("The Application stage requires a default role.");
        }

        var missing = RequiredLoanStages.FirstOrDefault(name => !seen.Contains(name));
        if (missing is not null)
            throw new ArgumentException($"The {missing} loan stage is required before approval or activation.");
    }

    private static void ValidateAccountingMappings(JsonElement content)
    {
        if (!TryReadAnyPath(content,
                ["accountingSetting.rows", "accountingSettings.rows", "accounting.rows", "accountingSetting", "accountingSettings", "accounting"],
                out var mappings) || mappings.ValueKind != JsonValueKind.Array)
            throw new ArgumentException("Configure all six captured accounting mappings before approving or activating a credit policy.");

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var mapping in mappings.EnumerateArray())
        {
            if (mapping.ValueKind != JsonValueKind.Object ||
                !TryGetProperty(mapping, "accountType", out var nameValue) ||
                nameValue.ValueKind != JsonValueKind.String ||
                string.IsNullOrWhiteSpace(nameValue.GetString()))
                throw new ArgumentException("Each accounting mapping requires an account type.");
            var name = nameValue.GetString()!.Trim();
            if (!AllowedAccountingMappings.Contains(name, StringComparer.OrdinalIgnoreCase))
                throw new ArgumentException($"Accounting mapping '{name}' is not in the captured mapping set.");
            if (!seen.Add(name))
                throw new ArgumentException($"Accounting mapping '{name}' is duplicated.");
            if (!TryGetProperty(mapping, "accounts", out var account) ||
                account.ValueKind != JsonValueKind.String ||
                string.IsNullOrWhiteSpace(account.GetString()))
                throw new ArgumentException($"Select an existing General Ledger Code for {name}.");
            if (!TryGetProperty(mapping, "type", out var type) ||
                type.ValueKind != JsonValueKind.String ||
                string.IsNullOrWhiteSpace(type.GetString()))
                throw new ArgumentException($"Accounting mapping Type is required for {name}.");
        }

        var missing = RequiredAccountingMappings.FirstOrDefault(name => !seen.Contains(name));
        if (missing is not null)
            throw new ArgumentException($"The {missing} accounting mapping is required.");
    }

    private static void ValidateConditionalTerms(JsonElement content)
    {
        if (TryReadAnyPath(content, ["terms.multiplierOnSavingsEnabled", "multiplierOnSavingsEnabled"], out var savingsEnabled) &&
            savingsEnabled.ValueKind == JsonValueKind.True &&
            (!TryReadAnyPath(content, ["terms.multiplierOnSavings", "multiplierOnSavings"], out var savingsMultiplier) ||
             !HasRequiredValue(savingsMultiplier, JsonValueKind.Number) || ReadNumber(savingsMultiplier) < 0))
            throw new ArgumentException("A non-negative savings multiplier is required when the savings multiplier is enabled.");

        if (TryReadAnyPath(content, ["terms.multiplierOnSharesEnabled", "multiplierOnSharesEnabled"], out var sharesEnabled) &&
            sharesEnabled.ValueKind == JsonValueKind.True &&
            (!TryReadAnyPath(content, ["terms.multiplierOnShares", "multiplierOnShares"], out var sharesMultiplier) ||
             !HasRequiredValue(sharesMultiplier, JsonValueKind.Number) || ReadNumber(sharesMultiplier) < 0))
            throw new ArgumentException("A non-negative shares multiplier is required when the shares multiplier is enabled.");
    }

    private static bool TryReadAnyPath(JsonElement content, IEnumerable<string> paths, out JsonElement value)
    {
        foreach (var path in paths)
        {
            var current = content;
            var found = true;
            foreach (var segment in path.Split('.'))
            {
                if (current.ValueKind != JsonValueKind.Object)
                {
                    found = false;
                    break;
                }
                var propertyValue = current.EnumerateObject()
                    .Where(item => string.Equals(item.Name, segment, StringComparison.OrdinalIgnoreCase))
                    .Select(item => item.Value)
                    .FirstOrDefault();
                if (propertyValue.ValueKind == JsonValueKind.Undefined)
                {
                    found = false;
                    break;
                }
                current = propertyValue;
            }
            if (found)
            {
                value = current;
                return true;
            }
        }

        value = default;
        return false;
    }

    private static bool TryGetProperty(JsonElement element, string propertyName, out JsonElement value)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (var property in element.EnumerateObject())
            {
                if (string.Equals(property.Name, propertyName, StringComparison.OrdinalIgnoreCase))
                {
                    value = property.Value;
                    return true;
                }
            }
        }
        value = default;
        return false;
    }

    private static string? ReadOptionalText(JsonElement element, string propertyName) =>
        TryGetProperty(element, propertyName, out var value) &&
        value.ValueKind == JsonValueKind.String &&
        !string.IsNullOrWhiteSpace(value.GetString())
            ? value.GetString()!.Trim()
            : null;

    private static void ValidateOptionalBoolean(JsonElement element, string propertyName)
    {
        if (TryGetProperty(element, propertyName, out var value) &&
            value.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
            throw new ArgumentException($"{propertyName} must be true or false.");
    }

    private static void ValidateOptionalText(JsonElement element, string propertyName)
    {
        if (TryGetProperty(element, propertyName, out var value) &&
            value.ValueKind is not (JsonValueKind.String or JsonValueKind.Null))
            throw new ArgumentException($"{propertyName} must be text.");
    }

    private static bool HasRequiredValue(JsonElement value, JsonValueKind expectedKind)
    {
        if (value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined or JsonValueKind.False)
            return false;
        if (expectedKind == JsonValueKind.String)
            return value.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(value.GetString());
        if (expectedKind == JsonValueKind.Number)
            return value.ValueKind == JsonValueKind.Number && value.TryGetDouble(out var number) && double.IsFinite(number);
        return value.ValueKind == expectedKind;
    }

    private static double ReadNumber(JsonElement value) => value.GetDouble();
}

public static class MembershipPolicyContractValidator
{
    private static readonly HashSet<string> AllowedStatuses =
        ["Active", "Approved", "Draft", "Inactive"];

    private static readonly HashSet<string> AllowedVerificationTypes =
        ["Email", "Phone", "PhoneEmail", "KYC", "Manual"];

    private static readonly HashSet<string> AllowedGroupTypes =
        ["VSLA", "Others", "School", "Church", "Employer"];

    public static bool RequiresExplicitRuleValues(string? status) =>
        string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase);

    public static void Validate(
        MembershipPolicyInput input,
        int currentMinKin = 1,
        int currentMaxKin = 2,
        int currentDormantDays = 365,
        bool requireExplicitRuleValues = false)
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
        if (input.VerificationType is { Length: > 64 })
            throw new ArgumentException("Verification type cannot exceed 64 characters.");
        if (!string.IsNullOrWhiteSpace(input.VerificationType) &&
            !AllowedVerificationTypes.Contains(input.VerificationType!.Trim(), StringComparer.OrdinalIgnoreCase))
            throw new ArgumentException("Select a verification type from the configured options.");

        if (requireExplicitRuleValues &&
            (input.MinNextOfKin is null || input.MaxNextOfKin is null || input.DormantDays is null))
            throw new ArgumentException("Minimum and maximum next of kin and dormant days are required.");

        if (input.EnableMemberVerification == true && string.IsNullOrWhiteSpace(input.VerificationType))
            throw new ArgumentException("Verification type is required when member verification is enabled.");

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

    public static string? NormalizeConfiguration(MembershipPolicyInput input)
    {
        var isDraft = string.Equals(input.Status, "Draft", StringComparison.OrdinalIgnoreCase);
        if (input.Configuration is not { ValueKind: not JsonValueKind.Null } configuration)
        {
            if (string.Equals(input.MemberType, "Group", StringComparison.OrdinalIgnoreCase) && !isDraft)
                throw new ArgumentException("Group policies require saved group settings.");
            return null;
        }
        if (configuration.ValueKind != JsonValueKind.Object)
            throw new ArgumentException("Membership policy configuration must be a JSON object.");
        var json = configuration.GetRawText();
        if (json.Length > 64_000)
            throw new ArgumentException("Membership policy configuration cannot exceed 64000 characters.");

        foreach (var flag in new[]
        {
            "allowMinors", "memberLoginEnabled", "enableMandatorySavings", "enableMandatoryShares",
            "allowDeactivateOrExit", "enableCreditProductMapping"
        })
            ValidateOptionalBoolean(configuration, flag);

        if (string.Equals(input.MemberType, "Group", StringComparison.OrdinalIgnoreCase) && !isDraft)
            ValidateGroupConfiguration(configuration);
        ValidateMandatoryProduct(configuration, "enableMandatorySavings", "mandatorySavings");
        ValidateMandatoryProduct(configuration, "enableMandatoryShares", "mandatoryShares");

        if (TryGetProperty(configuration, "fees", out var fees))
        {
            if (fees.ValueKind != JsonValueKind.Array)
                throw new ArgumentException("Membership policy fees must be a list.");
            foreach (var fee in fees.EnumerateArray())
            {
                if (fee.ValueKind != JsonValueKind.Object ||
                    !HasText(fee, "feeType") ||
                    !HasText(fee, "chargesType") ||
                    !HasFiniteNumber(fee, "amount", out var amount) ||
                    amount < 0)
                    throw new ArgumentException("Each membership fee needs a fee type, charges type and non-negative amount.");
                ValidateOptionalBoolean(fee, "autoDebit");
                ValidateOptionalBoolean(fee, "applyToMigratedMembers");
            }
        }

        return json;
    }

    public static IReadOnlyList<Guid> GetMandatoryProductIds(MembershipPolicyInput input)
    {
        if (input.Configuration is not { ValueKind: JsonValueKind.Object } configuration)
            return [];
        var ids = new List<Guid>();
        AddEnabledProductId(configuration, "enableMandatorySavings", "mandatorySavings", ids);
        AddEnabledProductId(configuration, "enableMandatoryShares", "mandatoryShares", ids);
        return ids;
    }

    private static void ValidateMandatoryProduct(JsonElement configuration, string enabledKey, string settingsKey)
    {
        if (!TryGetProperty(configuration, enabledKey, out var enabled) ||
            enabled.ValueKind != JsonValueKind.True)
            return;
        if (!TryGetProperty(configuration, settingsKey, out var settings) ||
            settings.ValueKind != JsonValueKind.Object ||
            !TryGetProperty(settings, "productId", out var productId) ||
            productId.ValueKind != JsonValueKind.String ||
            !Guid.TryParse(productId.GetString(), out _) ||
            !HasFiniteNumber(settings, "amount", out var amount) ||
            amount < 0)
            throw new ArgumentException("Enabled mandatory savings/shares requires a configured institution product and non-negative amount.");
    }

    private static void AddEnabledProductId(JsonElement configuration, string enabledKey, string settingsKey, ICollection<Guid> ids)
    {
        if (TryGetProperty(configuration, enabledKey, out var enabled) &&
            enabled.ValueKind == JsonValueKind.True &&
            TryGetProperty(configuration, settingsKey, out var settings) &&
            TryGetProperty(settings, "productId", out var productId) &&
            Guid.TryParse(productId.GetString(), out var id))
            ids.Add(id);
    }

    private static void ValidateGroupConfiguration(JsonElement configuration)
    {
        if (!TryGetProperty(configuration, "groupSettings", out var group) ||
            group.ValueKind != JsonValueKind.Object ||
            !HasText(group, "groupType") ||
            !AllowedGroupTypes.Contains(ReadText(group, "groupType") ?? "", StringComparer.OrdinalIgnoreCase) ||
            !HasFiniteNumber(group, "minimumNumberOfMembers", out var minimumMembers) ||
            !HasFiniteNumber(group, "maximumNumberOfMembers", out var maximumMembers) ||
            !HasFiniteNumber(group, "minimumNumberOfSignatories", out var signatories) ||
            !HasFiniteNumber(group, "minimumShareRequired", out var minimumShare))
            throw new ArgumentException("Group policies require group type, member limits, minimum signatories and minimum share.");

        if (minimumMembers < 0 || maximumMembers < 0 || signatories < 0 || minimumShare < 0)
            throw new ArgumentException("Group member limits, signatories and minimum share cannot be negative.");
        if (minimumMembers % 1 != 0 || maximumMembers % 1 != 0 || signatories % 1 != 0)
            throw new ArgumentException("Group member and signatory limits must be whole numbers.");
        if (minimumMembers > maximumMembers)
            throw new ArgumentException("Minimum group members cannot exceed maximum group members.");
        if (signatories > maximumMembers)
            throw new ArgumentException("Minimum signatories cannot exceed the maximum group size.");
        ValidateOptionalBoolean(group, "allowMemberInMultipleGroups");
    }

    private static bool HasText(JsonElement element, string propertyName) =>
        TryGetProperty(element, propertyName, out var value) &&
        value.ValueKind == JsonValueKind.String &&
        !string.IsNullOrWhiteSpace(value.GetString());

    private static string? ReadText(JsonElement element, string propertyName) =>
        TryGetProperty(element, propertyName, out var value) &&
        value.ValueKind == JsonValueKind.String
            ? value.GetString()?.Trim()
            : null;

    private static void ValidateOptionalBoolean(JsonElement element, string propertyName)
    {
        if (TryGetProperty(element, propertyName, out var value) &&
            value.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
            throw new ArgumentException($"{propertyName} must be true or false.");
    }

    private static void ValidateOptionalText(JsonElement element, string propertyName)
    {
        if (TryGetProperty(element, propertyName, out var value) &&
            value.ValueKind is not (JsonValueKind.String or JsonValueKind.Null))
            throw new ArgumentException($"{propertyName} must be text.");
    }

    private static bool HasFiniteNumber(JsonElement element, string propertyName, out double number)
    {
        number = 0;
        return TryGetProperty(element, propertyName, out var value) &&
               value.ValueKind == JsonValueKind.Number &&
               value.TryGetDouble(out number) &&
               double.IsFinite(number);
    }

    private static bool TryGetProperty(JsonElement element, string propertyName, out JsonElement value)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (var property in element.EnumerateObject())
            {
                if (string.Equals(property.Name, propertyName, StringComparison.OrdinalIgnoreCase))
                {
                    value = property.Value;
                    return true;
                }
            }
        }

        value = default;
        return false;
    }
}

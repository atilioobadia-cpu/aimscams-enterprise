using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed record PolicyReferenceDraftImportSummary(
    IReadOnlyList<string> Created, IReadOnlyList<string> Enriched, IReadOnlyList<string> AlreadyConfigured);

public static class PolicyReferenceDraftSeeder
{
    private sealed record CreditPolicyReference(
        string Name, string LoanType, decimal MinimumAmount, decimal MaximumAmount,
        string TenureUnit, int MinimumTenure, int MaximumTenure,
        string PortfolioCode, string InterestIncomeCode, bool IsBusiness, bool IsStaff,
        string? ApplicationRole);

    private sealed record LocalLedgerReference(string Code, string GroupType);

    private static readonly CreditPolicyReference[] CreditPolicyReferences =
    [
        new("ASSET FINANCING", "Business Individual Loans", 100000m, 20000000m, "Months", 4, 96, "1201", "4001", false, false, "LoanOfficer"),
        new("EMERGENCY LOAN", "Emergency Loans", 50000m, 10000000m, "Months", 1, 24, "1202", "4002", false, false, null),
        new("STAFF LOAN", "Emergency Loans", 100000m, 20000000m, "Months", 1, 24, "1205", "4005", false, true, null),
        new("BUSINESS LOAN", "Business Individual Loans", 500000m, 10000000m, "Weeks", 4, 96, "1203", "4004", true, false, null),
        new("HOUSING LOAN", "Housing Microfinance Loans", 500000m, 20000000m, "Months", 1, 180, "1204", "4003", false, false, null)
    ];
    public static async Task<PolicyReferenceDraftImportSummary> PrepareAsync(
        EnterpriseDbContext db, Guid institutionId, CancellationToken cancellationToken)
    {
        var created = new List<string>();
        var enriched = new List<string>();
        var unchanged = new List<string>();


        var memberships = await db.MembershipPolicies
            .Where(policy => policy.InstitutionId == institutionId).ToListAsync(cancellationToken);

        var references = new[]
        {
            (
                Code: "GROUP-POLICY", Name: "GROUP POLICY", MemberType: "Group", MinKin: 1, MaxKin: 4,
                Configuration: new JsonObject
                {
                    ["allowMinors"] = false,
                    ["enableMandatorySavings"] = false,
                    ["enableMandatoryShares"] = false,
                    ["allowDeactivateOrExit"] = true,
                    ["enableCreditProductMapping"] = false,
                    ["fees"] = new JsonArray(),
                    ["groupSettings"] = new JsonObject
                    {
                        ["groupType"] = "Others",
                        ["minimumNumberOfMembers"] = 1,
                        ["maximumNumberOfMembers"] = 15,
                        ["minimumNumberOfSignatories"] = 1,
                        ["minimumShareRequired"] = 0,
                        ["allowMemberInMultipleGroups"] = false
                    }
                }
            ),
            (
                Code: "INDIVIDUAL", Name: "INDIVIDUAL", MemberType: "Individual", MinKin: 1, MaxKin: 2,
                Configuration: new JsonObject
                {
                    ["allowMinors"] = false,
                    ["memberLoginEnabled"] = true,
                    ["enableMandatorySavings"] = false,
                    ["enableMandatoryShares"] = false,
                    ["allowDeactivateOrExit"] = true,
                    ["enableCreditProductMapping"] = false,
                    ["fees"] = new JsonArray()
                }
            )
        };

        foreach (var reference in references)
        {
            var existing = memberships.FirstOrDefault(policy =>
                Normalize(policy.Code) == Normalize(reference.Code) ||
                Normalize(policy.Name) == Normalize(reference.Name));

            if (existing is null)
            {
                existing = new MembershipPolicy
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institutionId,
                    Code = reference.Code,
                    Name = reference.Name,
                    Status = "Draft",
                    MemberType = reference.MemberType,
                    IsSavings = false,
                    IsShares = false,
                    IsFees = false,
                    IsMemberActivation = true,
                    SelfOnboardingPolicy = false,
                    MinNextOfKin = reference.MinKin,
                    MaxNextOfKin = reference.MaxKin,
                    DormantDays = 365,
                    AllowWithdraw = true,
                    AutoActiveUponDeposit = true,
                    EnableMemberVerification = true,
                    VerificationType = "Manual",
                    ConfigurationJson = reference.Configuration.ToJsonString()
                };
                db.MembershipPolicies.Add(existing);
                memberships.Add(existing);
                created.Add(existing.Name);
                continue;
            }

            if (!existing.Status.Equals("Draft", StringComparison.OrdinalIgnoreCase))
            {
                unchanged.Add(existing.Name);
                continue;
            }

            // These values were directly observed on the live policy editor.
            // Match only exact-name/code Draft records; never alter approved policy.
            var before = (existing.Code, existing.Name, existing.MemberType, existing.IsSavings,
                existing.IsShares, existing.IsFees, existing.IsMemberActivation, existing.SelfOnboardingPolicy,
                existing.MinNextOfKin, existing.MaxNextOfKin, existing.DormantDays, existing.AllowWithdraw,
                existing.AutoActiveUponDeposit, existing.EnableMemberVerification, existing.VerificationType);
            existing.Code = string.IsNullOrWhiteSpace(existing.Code) ? reference.Code : existing.Code;
            existing.Name = reference.Name;
            existing.MemberType = reference.MemberType;
            existing.IsSavings = false;
            existing.IsShares = false;
            existing.IsFees = false;
            existing.IsMemberActivation = true;
            existing.SelfOnboardingPolicy = false;
            existing.MinNextOfKin = reference.MinKin;
            existing.MaxNextOfKin = reference.MaxKin;
            existing.DormantDays = 365;
            existing.AllowWithdraw = true;
            existing.AutoActiveUponDeposit = true;
            existing.EnableMemberVerification = true;
            existing.VerificationType = "Manual";
            var scalarChanged = before != (existing.Code, existing.Name, existing.MemberType, existing.IsSavings,
                existing.IsShares, existing.IsFees, existing.IsMemberActivation, existing.SelfOnboardingPolicy,
                existing.MinNextOfKin, existing.MaxNextOfKin, existing.DormantDays, existing.AllowWithdraw,
                existing.AutoActiveUponDeposit, existing.EnableMemberVerification, existing.VerificationType);

            var originalConfiguration = ParseObject(existing.ConfigurationJson);
            var configuration = originalConfiguration.DeepClone() as JsonObject ?? new JsonObject();
            MergeReferenceConfiguration(configuration, reference.Configuration);
            var configurationChanged = !JsonNode.DeepEquals(configuration, originalConfiguration);
            if (configurationChanged) existing.ConfigurationJson = configuration.ToJsonString();
            if (scalarChanged || configurationChanged)
            {
                existing.UpdatedAt = DateTimeOffset.UtcNow;
                enriched.Add(existing.Name);
            }
            else unchanged.Add(existing.Name);
        }

        var policies = await db.CreditProductPolicies
            .Where(policy => policy.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var products = await db.LoanProducts.Include(product => product.Charges)
            .Where(product => product.InstitutionId == institutionId)
            .OrderBy(product => product.Name).ToListAsync(cancellationToken);

        foreach (var product in products)
        {
            var existing = policies.FirstOrDefault(policy =>
                Normalize(policy.Name) == Normalize(product.Name) ||
                Normalize(policy.Code) == Normalize(CreateCode(product.Name)));
            if (existing is null)
            {
                existing = new CreditProductPolicy
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institutionId,
                    Code = CreateCode(product.Name),
                    Name = product.Name,
                    Status = "Draft",
                    Description = "Draft copied from the institution's saved loan product. Reference role and ledger values are matched only to this institution's configured records."
                };
                existing.ContentJson = BuildCreditContent(product).ToJsonString();
                db.CreditProductPolicies.Add(existing);
                policies.Add(existing);
                created.Add(existing.Name);
            }
            else if (!existing.Status.Equals("Draft", StringComparison.OrdinalIgnoreCase))
            {
                unchanged.Add(existing.Name);
            }
            else
            {
                var current = ParseObject(existing.ContentJson);
                if (MergeMissing(current, BuildCreditContent(product)))
                {
                    existing.ContentJson = current.ToJsonString();
                    existing.UpdatedAt = DateTimeOffset.UtcNow;
                    enriched.Add(existing.Name);
                }
                else unchanged.Add(existing.Name);
            }
        }

        var configuredRoles = await (from role in db.Roles.AsNoTracking()
                                     join grant in db.RoleAccessGrants.AsNoTracking() on role.Id equals grant.RoleId
                                     where grant.InstitutionId == institutionId && role.Name != null
                                     select role.Name!).Distinct().ToListAsync(cancellationToken);
        var configuredLedgers = await (from ledger in db.CoaLedgers.AsNoTracking()
                                       join coaGroup in db.CoaGroups.AsNoTracking()
                                           on new { ledger.InstitutionId, ledger.GroupId } equals new { coaGroup.InstitutionId, GroupId = coaGroup.Id }
                                       where ledger.InstitutionId == institutionId && ledger.IsActive && coaGroup.IsActive
                                       select new LocalLedgerReference(ledger.Code, coaGroup.GroupType)).ToListAsync(cancellationToken);

        foreach (var reference in CreditPolicyReferences)
        {
            var existing = policies.FirstOrDefault(policy =>
                Normalize(policy.Name) == Normalize(reference.Name) ||
                Normalize(policy.Code) == Normalize(CreateCode(reference.Name)));
            var referenceContent = BuildReferenceCreditContent(reference, configuredRoles, configuredLedgers);
            if (existing is null)
            {
                existing = new CreditProductPolicy
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institutionId,
                    Code = CreateCode(reference.Name),
                    Name = reference.Name,
                    Status = "Draft",
                    Description = "Incomplete Draft from the live reference. Any role or COA mapping not found in this institution remains unset."
                };
                existing.ContentJson = referenceContent.ToJsonString();
                db.CreditProductPolicies.Add(existing);
                policies.Add(existing);
                created.Add(existing.Name);
                continue;
            }

            if (!existing.Status.Equals("Draft", StringComparison.OrdinalIgnoreCase))
            {
                unchanged.Add(existing.Name);
                continue;
            }

            var current = ParseObject(existing.ContentJson);
            if (MergeMissing(current, referenceContent))
            {
                existing.ContentJson = current.ToJsonString();
                existing.UpdatedAt = DateTimeOffset.UtcNow;
                if (!created.Contains(existing.Name, StringComparer.OrdinalIgnoreCase))
                    enriched.Add(existing.Name);
            }
            else if (!created.Contains(existing.Name, StringComparer.OrdinalIgnoreCase))
            {
                unchanged.Add(existing.Name);
            }
        }

        return new PolicyReferenceDraftImportSummary(created, enriched, unchanged);
    }

    private static void MergeReferenceConfiguration(JsonObject target, JsonObject source)
    {
        foreach (var item in source)
        {
            var key = target.Select(pair => pair.Key)
                .FirstOrDefault(candidate => candidate.Equals(item.Key, StringComparison.OrdinalIgnoreCase)) ?? item.Key;
            if (item.Value is JsonObject sourceObject)
            {
                var targetObject = target[key] as JsonObject ?? new JsonObject();
                target[key] = targetObject;
                MergeReferenceConfiguration(targetObject, sourceObject);
            }
            else
            {
                target[key] = item.Value?.DeepClone();
            }
        }
    }

    private static JsonObject BuildReferenceCreditContent(
        CreditPolicyReference policy, IReadOnlyList<string> configuredRoles,
        IReadOnlyList<LocalLedgerReference> configuredLedgers)
    {
        string? Role(string? referenceName) => referenceName is null ? null :
            configuredRoles.FirstOrDefault(name => Normalize(name) == Normalize(referenceName));

        string? Ledger(string code, string expectedType)
        {
            var matches = configuredLedgers.Where(item =>
                string.Equals(item.Code, code, StringComparison.Ordinal) &&
                NormalizeType(item.GroupType) == NormalizeType(expectedType)).ToArray();
            return matches.Length == 1 ? code : null;
        }

        JsonObject Stage(string name, string? sourceRole)
        {
            var role = Role(sourceRole);
            return new JsonObject
            {
                ["loanStage"] = name,
                ["cppRequiredApproval"] = true,
                ["defaultRole"] = role,
                ["defaultAssignee"] = null,
                ["description"] = sourceRole is not null && role is null
                    ? $"Reference role: {sourceRole}; select a configured institution role."
                    : null
            };
        }

        JsonObject Mapping(string name, string code, string type) => new()
        {
            ["accountType"] = name,
            ["accounts"] = Ledger(code, type),
            ["type"] = type
        };

        var roleNames = policy.IsBusiness
            ? new[] { "Admin", "Admin", "Admin", "Admin" }
            : new[] { "LoanOfficer", "CreditOfficer", "Accountant", "Managing Director" };
        var charges = new JsonArray
        {
            new JsonObject
            {
                ["paymentMode"] = "Payment Upon Processing And Disbursement",
                ["chargeName"] = "LOAN MANAGEMENT FEE", ["chargeFeeType"] = "Percentage",
                ["chargeCriteria"] = "Percentage", ["chargeFrequency"] = "N/A",
                ["component"] = "Loan Amount", ["value"] = 5
            },
            new JsonObject
            {
                ["paymentMode"] = "Payment Upon Delayed Repayment",
                ["chargeName"] = "LOAN PENALTY", ["chargeFeeType"] = "Percentage",
                ["chargeCriteria"] = "Percentage", ["chargeFrequency"] = "Weekly",
                ["component"] = "Current Due Principal And Interest", ["value"] = 0.5
            }
        };
        var stages = new JsonArray
        {
            Stage("Application", policy.ApplicationRole),
            Stage("KYC & Documentation", roleNames[0]),
            Stage("Guarantor & Collateral", roleNames[1]),
            Stage("Eligibility & Credit Verification", roleNames[2]),
            Stage("Sanctions & Approval", roleNames[3])
        };

        return new JsonObject
        {
            ["basicDetails"] = new JsonObject { ["name"] = policy.Name, ["loanType"] = policy.LoanType, ["active"] = null },
            ["terms"] = new JsonObject
            {
                ["minimumLoanAmount"] = policy.MinimumAmount,
                ["maximumLoanAmount"] = policy.MaximumAmount,
                ["tenurePeriod"] = policy.TenureUnit,
                ["minimumTenure"] = policy.MinimumTenure,
                ["maximumTenure"] = policy.MaximumTenure,
                ["interestOnGracePeriod"] = false,
                ["multiplierOnSavings"] = 1,
                ["multiplierOnShares"] = 1
            },
            ["settings"] = new JsonObject
            {
                ["beforeDueDateNotificationDays"] = 0,
                ["gracePeriodBeforeArrear"] = 0,
                ["overDueDateNotificationDays"] = 0,
                ["daysBeforeBecomingNpa"] = 0,
                ["afterDefaultNotificationDays"] = 0,
                ["enableMultipleDisbursements"] = false,
                ["enableMultipleLoanApplications"] = false,
                ["quickLoan"] = false
            },
            ["repayments"] = new JsonObject
            {
                ["repaymentStrategy"] = "Charges, Interest and Principal",
                ["advancePaymentStrategy"] = policy.IsStaff ? "Principal" : "Charges, Interest and Principal",
                ["advancePaymentsAdjustment"] = "Adjust Next Installment",
                ["showRunningBalanceOnStatement"] = true,
                ["showScheduleOnStatement"] = false,
                ["recalculateInterestOnRepayment"] = policy.IsStaff,
                ["recalculateInterestOnAccrual"] = false,
                ["balloonPayment"] = false
            },
            ["interest"] = new JsonObject
            {
                ["interestRate"] = 3.5,
                ["interestRateType"] = "Fixed",
                ["periodType"] = "Month",
                ["interestRateCalculationMethod"] = "Reducing Balance With Equal Installment",
                ["fixedYearlyInterest"] = false
            },
            ["income"] = new JsonObject
            {
                ["configureType"] = "Accrual",
                ["accrualInterestCalculationTerm"] = "On Due Date",
                ["accrueInterestAfterMaturity"] = false
            },
            ["quickLoan"] = new JsonObject { ["quickLoan"] = false },
            ["loanCharges"] = charges,
            ["loanStages"] = new JsonObject { ["rows"] = stages },
            ["accountingSetting"] = new JsonObject
            {
                ["rows"] = new JsonArray
                {
                    Mapping("Loan Portfolio Account", policy.PortfolioCode, "Assets"),
                    Mapping("Accrued Account", "1505", "Assets"),
                    Mapping("Income From Interest", policy.InterestIncomeCode, "Income"),
                    Mapping("Expenses Losses Written Off", "5004", "Expense"),
                    Mapping("Overpayment Account", "2004", "Liablities"),
                    Mapping("Loan Suspense Account", policy.IsStaff ? "1205" : "1206", "Assets")
                }
            },
            ["autoDebitRules"] = new JsonObject { ["rows"] = new JsonArray() }
        };
    }

    private static string NormalizeType(string value) => Normalize(value) switch
    {
        "ASSET" or "ASSETS" => "ASSET",
        "LIABILITY" or "LIABILITIES" or "LIABLITIES" or "LIABILITIESANDOWNERSEQUITY" => "LIABILITY",
        "INCOME" or "INCOMES" => "INCOME",
        "EXPENSE" or "EXPENSES" => "EXPENSE",
        var other => other
    };

    private static JsonObject BuildCreditContent(LoanProduct product)
    {
        var charges = new JsonArray();
        foreach (var charge in product.Charges.OrderBy(charge => charge.ChargeName))
            charges.Add(new JsonObject
            {
                ["paymentMode"] = charge.PaymentMode,
                ["paymentUponLoanRepayment"] = charge.PaymentUponLoanRepayment,
                ["chargeName"] = charge.ChargeName,
                ["chargeFeeType"] = charge.ChargeFeeType,
                ["component"] = charge.Component,
                ["value"] = charge.Value
            });

        return new JsonObject
        {
            ["basicDetails"] = new JsonObject
            {
                ["name"] = product.Name,
                ["loanType"] = product.LoanType,
                ["active"] = product.Status.Equals("Active", StringComparison.OrdinalIgnoreCase)
            },
            ["terms"] = new JsonObject
            {
                ["minimumLoanAmount"] = product.MinimumLoanAmount,
                ["maximumLoanAmount"] = product.MaximumLoanAmount,
                ["tenurePeriod"] = product.TenureUnit,
                ["minimumTenure"] = product.TenureMin,
                ["maximumTenure"] = product.TenureMax,
                ["gracePeriod"] = product.GracePeriod,
                ["interestOnGracePeriod"] = product.InterestOnGracePeriod,
                ["multiplierOnSavings"] = product.MultiplierOnSavings,
                ["multiplierOnShares"] = product.MultiplierOnShares
            },
            ["settings"] = new JsonObject
            {
                ["beforeDueDateNotificationDays"] = product.BeforeDueDateNotificationDays,
                ["gracePeriodBeforeArrear"] = product.GracePeriodBeforeArrear,
                ["overDueDateNotificationDays"] = product.OverDueDateNotificationDays,
                ["daysBeforeBecomingNpa"] = product.DaysBeforeNPA,
                ["afterDefaultNotificationDays"] = product.AfterDefaultNotificationDays,
                ["provisioningName"] = product.LoanProvisioning,
                ["enableMultipleDisbursements"] = product.EnableMultipleDisbursements,
                ["excludeHolidaysOnArrears"] = product.ExcludeHolidaysOnArrears,
                ["enableMultipleLoans"] = product.EnableMultipleLoans
            },
            ["repayments"] = new JsonObject
            {
                ["repaymentStrategy"] = product.RepaymentStrategy,
                ["advancePaymentStrategy"] = product.AdvancePaymentStrategy,
                ["advancePaymentsAdjustment"] = product.AdvancePaymentsAdjustment,
                ["recalculateInterestOnRepayment"] = product.RecalculateInterestOnRepayment,
                ["recalculateInterestOnAccrual"] = product.RecalculateInterestOnAccrual
            },
            ["interest"] = new JsonObject
            {
                ["interestRate"] = product.InterestRate,
                ["interestRateType"] = product.InterestRateType,
                ["periodType"] = product.InterestRatePeriod,
                ["interestRateCalculationMethod"] = product.InterestRateCalculationMethod,
                ["fixedYearlyInterest"] = product.FixedYearlyInterest
            },
            ["income"] = new JsonObject
            {
                ["configureType"] = product.ConfigureType,
                ["accrualInterestCalculationTerm"] = product.AccrualInterestCalculationTerm,
                ["accrueInterestAfterMaturity"] = product.AccrueInterestAfterMaturity
            },
            ["quickLoan"] = new JsonObject { ["quickLoan"] = product.QuickLoan },
            ["guarantorsAndCollateral"] = new JsonObject
            {
                ["guarantors"] = product.Guarantors,
                ["minimumNumberOfGuarantors"] = product.MinimumGuarantors,
                ["collateralType"] = product.CollateralType,
                ["collateralRatio"] = product.CollateralRatio
            },
            ["loanCharges"] = charges,
            ["loanStages"] = new JsonObject { ["rows"] = new JsonArray() },
            ["accountingSetting"] = new JsonObject { ["rows"] = new JsonArray() },
            ["autoDebitRules"] = new JsonObject { ["rows"] = new JsonArray() }
        };
    }

    private static JsonObject ParseObject(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new JsonObject();
        try { return JsonNode.Parse(json) as JsonObject ?? new JsonObject(); }
        catch (JsonException) { return new JsonObject(); }
    }

    private static bool MergeMissing(JsonObject target, JsonObject source)
    {
        var changed = false;
        foreach (var item in source)
        {
            var key = target.Select(pair => pair.Key)
                .FirstOrDefault(existing => existing.Equals(item.Key, StringComparison.OrdinalIgnoreCase));
            if (key is null)
            {
                target[item.Key] = item.Value?.DeepClone();
                changed = true;
            }
            else if (target[key] is null && item.Value is not null)
            {
                target[key] = item.Value.DeepClone();
                changed = true;
            }
            else if (target[key] is JsonObject targetObject && item.Value is JsonObject sourceObject)
            {
                changed |= MergeMissing(targetObject, sourceObject);
            }
            else if (target[key] is JsonArray targetArray && item.Value is JsonArray sourceArray &&
                     sourceArray.Count > 0)
            {
                var identityProperty = new[] { "loanStage", "accountType", "chargeName" }
                    .FirstOrDefault(property => sourceArray.OfType<JsonObject>().Any(row => row.ContainsKey(property)));
                if (targetArray.Count == 0)
                {
                    target[key] = sourceArray.DeepClone();
                    changed = true;
                }
                else if (identityProperty is not null)
                {
                    foreach (var sourceRow in sourceArray.OfType<JsonObject>())
                    {
                        var identity = sourceRow[identityProperty]?.GetValue<string>();
                        if (string.IsNullOrWhiteSpace(identity)) continue;
                        var targetRow = targetArray.OfType<JsonObject>().FirstOrDefault(row =>
                            string.Equals(row[identityProperty]?.GetValue<string>(), identity, StringComparison.OrdinalIgnoreCase));
                        if (targetRow is null)
                        {
                            targetArray.Add(sourceRow.DeepClone());
                            changed = true;
                        }
                        else changed |= MergeMissing(targetRow, sourceRow);
                    }
                }
            }
        }
        return changed;
    }

    private static string CreateCode(string name)
    {
        var code = string.Concat(name.Select(character =>
            char.IsLetterOrDigit(character) ? char.ToUpperInvariant(character) : '-'));
        while (code.Contains("--", StringComparison.Ordinal))
            code = code.Replace("--", "-", StringComparison.Ordinal);
        return code.Trim('-');
    }

    private static string Normalize(string value) =>
        string.Concat(value.Where(char.IsLetterOrDigit)).ToUpperInvariant();
}

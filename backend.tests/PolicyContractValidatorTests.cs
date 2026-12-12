using System.Text.Json;
using Aimscams.Enterprise.Api.Settings;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class PolicyContractValidatorTests
{
    [Fact]
    public void Credit_policy_code_is_trimmed_and_normalized()
    {
        using var document = JsonDocument.Parse("{\"terms\":{\"maximumLoanAmount\":1000}}");
        var input = new CreditProductPolicyInput("  biz-01 ", " Business ", "Draft", "  Description  ", document.RootElement);
        var normalized = CreditProductPolicyContractValidator.Normalize(input);
        Assert.Equal("BIZ-01", normalized.Code);
        Assert.Equal("Business", normalized.Name);
        Assert.Equal("Draft", normalized.Status);
        Assert.Equal("Description", normalized.Description);
        Assert.Equal(document.RootElement.GetRawText(), normalized.ContentJson);
    }

    [Theory]
    [InlineData("[]")]
    [InlineData("\"scalar\"")]
    [InlineData("42")]
    [InlineData("true")]
    public void Credit_policy_content_must_be_a_json_object(string json)
    {
        using var document = JsonDocument.Parse(json);
        var input = new CreditProductPolicyInput("CREDIT-1", "Credit policy", "Draft", null, document.RootElement);
        Assert.Throws<ArgumentException>(() => CreditProductPolicyContractValidator.Normalize(input));
    }

    [Theory]
    [InlineData("Active")]
    [InlineData("Approved")]
    public void Operational_credit_policy_requires_a_nonempty_configuration(string status)
    {
        using var document = JsonDocument.Parse("{}");
        var input = new CreditProductPolicyInput("CREDIT-1", "Credit policy", status, null, document.RootElement);
        Assert.Throws<ArgumentException>(() => CreditProductPolicyContractValidator.Normalize(input));
    }

    [Fact]
    public void Draft_credit_policy_may_be_saved_without_configuration()
    {
        var input = new CreditProductPolicyInput("credit-1", "Credit policy", "Draft", null, null);
        var normalized = CreditProductPolicyContractValidator.Normalize(input);
        Assert.Equal("CREDIT-1", normalized.Code);
        Assert.Null(normalized.ContentJson);
    }

    [Theory]
    [InlineData(-1, 4, 365)]
    [InlineData(1, 21, 365)]
    [InlineData(5, 4, 365)]
    [InlineData(1, 4, -1)]
    [InlineData(1, 4, 36501)]
    public void Membership_policy_rejects_rules_outside_the_form_constraints(int minKin, int maxKin, int dormantDays)
    {
        var input = new MembershipPolicyInput("Group", null, "Approved", "GROUP", "Group",
            MinNextOfKin: minKin, MaxNextOfKin: maxKin, DormantDays: dormantDays);
        Assert.Throws<ArgumentException>(() => MembershipPolicyContractValidator.Validate(input));
    }

    [Fact]
    public void Membership_policy_accepts_valid_group_rules()
    {
        var input = new MembershipPolicyInput("Group", null, "Approved", "GROUP", "Group",
            MinNextOfKin: 1, MaxNextOfKin: 4, DormantDays: 365);
        MembershipPolicyContractValidator.Validate(input);
    }

    [Fact]
    public void Membership_policy_update_validates_merged_values()
    {
        var input = new MembershipPolicyInput("Group", null, "Approved", "GROUP", "Group",
            MinNextOfKin: 5);
        Assert.Throws<ArgumentException>(() =>
            MembershipPolicyContractValidator.Validate(input, currentMinKin: 1, currentMaxKin: 4, currentDormantDays: 365));
    }
}

using System.Text.Json;
using Aimscams.Enterprise.Api.Settings;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class PolicyContractValidatorTests
{
    private const string CompleteOperationalCreditPolicy = """{"terms":{"minimumLoanAmount":10,"maximumLoanAmount":1000,"tenurePeriod":"Months","minimumTenure":1,"maximumTenure":6},"interest":{"interestRate":5,"interestRateCalculationMethod":"Reducing balance","periodType":"Month"},"income":{"configureType":"Accrual","accrualInterestCalculationTerm":"Monthly"},"loanStages":[{"loanStage":"Application","defaultRole":"Loan Officer"},{"loanStage":"KYC & Documentation"},{"loanStage":"Guarantor & Collateral"},{"loanStage":"Eligibility & Credit Verification"},{"loanStage":"Fee & Payments"},{"loanStage":"Sanctions & Approval"},{"loanStage":"Disbursement"}],"accountingSetting":[{"accountType":"Loan Portfolio Account","accounts":"1201","type":"Asset"},{"accountType":"Accrued Account","accounts":"1505","type":"Asset"},{"accountType":"Income From Interest","accounts":"4001","type":"Income"},{"accountType":"Expenses Losses Written Off","accounts":"5004","type":"Expense"},{"accountType":"Overpayment Account","accounts":"2004","type":"Liability"},{"accountType":"Loan Suspense Account","accounts":"1206","type":"Asset"}]}""";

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

    [Theory]
    [InlineData("""{"terms":{"maximumLoanAmount":1000}}""")]
    [InlineData("""{"terms":{"minimumLoanAmount":10,"maximumLoanAmount":1000,"tenurePeriod":"Months","minimumTenure":12,"maximumTenure":6},"interest":{"interestRate":5,"interestRateCalculationMethod":"Reducing balance","periodType":"Month"},"income":{"configureType":"Accrual","accrualInterestCalculationTerm":"Monthly"}}""")]
    [InlineData("""{"terms":{"minimumLoanAmount":10,"maximumLoanAmount":1000,"tenurePeriod":"Months","minimumTenure":1,"maximumTenure":6},"interest":{"interestRate":-1,"interestRateCalculationMethod":"Reducing balance","periodType":"Month"},"income":{"configureType":"Accrual","accrualInterestCalculationTerm":"Monthly"}}""")]
    public void Operational_credit_policy_rejects_incomplete_or_inconsistent_required_terms(string json)
    {
        using var document = JsonDocument.Parse(json);
        var input = new CreditProductPolicyInput("CREDIT-1", "Credit policy", "Approved", null, document.RootElement);
        Assert.Throws<ArgumentException>(() => CreditProductPolicyContractValidator.Normalize(input));
    }

    [Fact]
    public void Operational_credit_policy_accepts_captured_required_fields()
    {
        using var document = JsonDocument.Parse(CompleteOperationalCreditPolicy);
        var input = new CreditProductPolicyInput("CREDIT-1", "Credit policy", "Approved", null, document.RootElement);
        var normalized = CreditProductPolicyContractValidator.Normalize(input);
        Assert.NotNull(normalized.ContentJson);
    }

    [Fact]
    public void Operational_credit_policy_accepts_the_current_reference_stage_set()
    {
        var json = CompleteOperationalCreditPolicy
            .Replace(",{\"loanStage\":\"Fee & Payments\"}", "")
            .Replace(",{\"loanStage\":\"Disbursement\"}", "");
        using var document = JsonDocument.Parse(json);
        var normalized = CreditProductPolicyContractValidator.Normalize(
            new CreditProductPolicyInput("CREDIT-1", "Credit policy", "Approved", null, document.RootElement));
        Assert.NotNull(normalized.ContentJson);
    }

    [Fact]
    public void Operational_credit_policy_rejects_missing_stage_or_accounting_contracts()
    {
        using var document = JsonDocument.Parse("""{"terms":{"minimumLoanAmount":10,"maximumLoanAmount":1000,"tenurePeriod":"Months","minimumTenure":1,"maximumTenure":6},"interest":{"interestRate":5,"interestRateCalculationMethod":"Reducing balance","periodType":"Month"},"income":{"configureType":"Accrual","accrualInterestCalculationTerm":"Monthly"}}""");
        var input = new CreditProductPolicyInput("CREDIT-1", "Credit policy", "Approved", null, document.RootElement);
        Assert.Throws<ArgumentException>(() => CreditProductPolicyContractValidator.Normalize(input));
    }

    [Fact]
    public void Operational_credit_policy_accepts_product_specific_write_off_income_mapping()
    {
        var json = CompleteOperationalCreditPolicy.Replace("]}", ",{\"accountType\":\"Income from write off\",\"accounts\":\"1205\",\"type\":\"Assets\"}]}");
        using var document = JsonDocument.Parse(json);
        var normalized = CreditProductPolicyContractValidator.Normalize(
            new CreditProductPolicyInput("STAFF-01", "STAFF LOAN", "Approved", null, document.RootElement));
        Assert.Equal(7, CreditProductPolicyContractValidator.GetAccountingLedgerCodes(normalized.ContentJson).Count);
    }

    [Fact]
    public void Operational_credit_policy_rejects_unknown_accounting_mapping()
    {
        var json = CompleteOperationalCreditPolicy.Replace("]}", ",{\"accountType\":\"Unapproved Mapping\",\"accounts\":\"1205\",\"type\":\"Assets\"}]}");
        using var document = JsonDocument.Parse(json);
        Assert.Throws<ArgumentException>(() => CreditProductPolicyContractValidator.Normalize(
            new CreditProductPolicyInput("CREDIT-1", "Credit policy", "Approved", null, document.RootElement)));
    }

    [Fact]
    public void Operational_credit_policy_accepts_all_captured_stages_and_mappings()
    {
        using var document = JsonDocument.Parse(CompleteOperationalCreditPolicy);
        var input = new CreditProductPolicyInput("CREDIT-1", "Credit policy", "Approved", null, document.RootElement);
        var normalized = CreditProductPolicyContractValidator.Normalize(input);
        Assert.Equal(6, CreditProductPolicyContractValidator.GetAccountingLedgerCodes(normalized.ContentJson).Count);
    }

    [Fact]
    public void Credit_policy_ledger_codes_are_extracted_for_institution_lookup_validation()
    {
        using var document = JsonDocument.Parse(CompleteOperationalCreditPolicy);
        var values = CreditProductPolicyContractValidator.Normalize(
            new CreditProductPolicyInput("CREDIT-1", "Credit policy", "Approved", null, document.RootElement));
        Assert.Contains("1201", CreditProductPolicyContractValidator.GetAccountingLedgerCodes(values.ContentJson));
    }

    [Fact]
    public void Credit_policy_accepts_legacy_nested_stage_and_mapping_rows()
    {
        using var document = JsonDocument.Parse("""{"terms":{"minimumLoanAmount":10,"maximumLoanAmount":1000,"tenurePeriod":"Months","minimumTenure":1,"maximumTenure":6},"interest":{"interestRate":5,"interestRateCalculationMethod":"Reducing balance","periodType":"Month"},"income":{"configureType":"Accrual","accrualInterestCalculationTerm":"Monthly"},"loanStages":{"rows":[{"loanStage":"Application","defaultRole":"Loan Officer"},{"loanStage":"KYC & Documentation"},{"loanStage":"Guarantor & Collateral"},{"loanStage":"Eligibility & Credit Verification"},{"loanStage":"Fee & Payments"},{"loanStage":"Sanctions & Approval"},{"loanStage":"Disbursement"}]},"accountingSetting":{"rows":[{"accountType":"Loan Portfolio Account","accounts":"1201","type":"Asset"},{"accountType":"Accrued Account","accounts":"1505","type":"Asset"},{"accountType":"Income From Interest","accounts":"4001","type":"Income"},{"accountType":"Expenses Losses Written Off","accounts":"5004","type":"Expense"},{"accountType":"Overpayment Account","accounts":"2004","type":"Liability"},{"accountType":"Loan Suspense Account","accounts":"1206","type":"Asset"}]}}""");
        var normalized = CreditProductPolicyContractValidator.Normalize(new CreditProductPolicyInput(
            "CREDIT-1", "Credit policy", "Approved", null, document.RootElement));

        Assert.Equal(6, CreditProductPolicyContractValidator.GetAccountingLedgerCodes(normalized.ContentJson).Count);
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
    public void New_membership_policy_requires_explicit_reference_required_rule_values()
    {
        var input = new MembershipPolicyInput("Individual", null, "Approved", "INDIVIDUAL", "Individual");
        Assert.Throws<ArgumentException>(() => MembershipPolicyContractValidator.Validate(input, requireExplicitRuleValues: true));
    }

    [Fact]
    public void Draft_membership_policy_can_be_saved_without_rule_values()
    {
        var input = new MembershipPolicyInput("Individual", null, "Draft", "INDIVIDUAL", "Individual");
        MembershipPolicyContractValidator.Validate(input, requireExplicitRuleValues: MembershipPolicyContractValidator.RequiresExplicitRuleValues(input.Status));
    }

    [Theory]
    [InlineData("Email")]
    [InlineData("Phone")]
    [InlineData("PhoneEmail")]
    [InlineData("KYC")]
    [InlineData("Manual")]
    public void Membership_policy_accepts_observed_verification_types(string verificationType)
    {
        var input = new MembershipPolicyInput("Individual", null, "Approved", "INDIVIDUAL", "Individual",
            EnableMemberVerification: true, VerificationType: verificationType);
        MembershipPolicyContractValidator.Validate(input);
    }

    [Fact]
    public void Membership_policy_rejects_unknown_verification_type()
    {
        var input = new MembershipPolicyInput("Individual", null, "Approved", "INDIVIDUAL", "Individual",
            EnableMemberVerification: true, VerificationType: "Biometric");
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
    public void Draft_group_membership_policy_can_be_saved_without_group_configuration()
    {
        var input = new MembershipPolicyInput("GROUP POLICY", null, "Draft", MemberType: "Group",
            MinNextOfKin: 1, MaxNextOfKin: 4, DormantDays: 365);

        MembershipPolicyContractValidator.Validate(input, requireExplicitRuleValues: true);

        Assert.Null(MembershipPolicyContractValidator.NormalizeConfiguration(input));
    }

    [Fact]
    public void Draft_group_membership_policy_can_be_saved_with_empty_group_settings()
    {
        using var configuration = JsonDocument.Parse("""{"groupSettings":{}}""");
        var input = new MembershipPolicyInput("GROUP POLICY", null, "Draft", MemberType: "Group",
            MinNextOfKin: 1, MaxNextOfKin: 4, DormantDays: 365, Configuration: configuration.RootElement);

        Assert.NotNull(MembershipPolicyContractValidator.NormalizeConfiguration(input));
    }

    [Fact]
    public void Approved_group_membership_policy_still_requires_group_configuration()
    {
        var input = new MembershipPolicyInput("GROUP POLICY", null, "Approved", MemberType: "Group",
            MinNextOfKin: 1, MaxNextOfKin: 4, DormantDays: 365);

        Assert.Throws<ArgumentException>(() => MembershipPolicyContractValidator.NormalizeConfiguration(input));
    }
    [Fact]
    public void Group_membership_configuration_requires_captured_group_fields_and_valid_limits()
    {
        using var invalid = JsonDocument.Parse("""{"groupSettings":{"groupType":"Others","minimumNumberOfMembers":5,"maximumNumberOfMembers":2,"minimumNumberOfSignatories":1,"minimumShareRequired":1000}}""");
        var input = new MembershipPolicyInput("Group", null, "Approved", "GROUP", "Group", Configuration: invalid.RootElement);
        Assert.Throws<ArgumentException>(() => MembershipPolicyContractValidator.NormalizeConfiguration(input));
    }

    [Fact]
    public void Membership_configuration_rejects_enabled_mandatory_product_without_product_and_amount()
    {
        using var configuration = JsonDocument.Parse("""{"enableMandatorySavings":true}""");
        var input = new MembershipPolicyInput("Individual", null, "Approved", "INDIVIDUAL", "Individual", Configuration: configuration.RootElement);
        Assert.Throws<ArgumentException>(() => MembershipPolicyContractValidator.NormalizeConfiguration(input));
    }

    [Fact]
    public void Membership_configuration_returns_only_configured_product_references()
    {
        using var configuration = JsonDocument.Parse("""{"enableMandatorySavings":true,"mandatorySavings":{"productId":"d9ad6a50-0342-40f5-8a01-3cf4fd488001","amount":100},"enableMandatoryShares":false}""");
        var input = new MembershipPolicyInput("Individual", null, "Approved", "INDIVIDUAL", "Individual", Configuration: configuration.RootElement);
        Assert.Single(MembershipPolicyContractValidator.GetMandatoryProductIds(input));
    }

    [Fact]
    public void Group_membership_configuration_accepts_captured_fields()
    {
        using var valid = JsonDocument.Parse("""{"groupSettings":{"groupType":"Others","minimumNumberOfMembers":2,"maximumNumberOfMembers":20,"minimumNumberOfSignatories":1,"minimumShareRequired":1000,"allowMemberInMultipleGroups":false},"allowMinors":false,"fees":[]}""");
        var input = new MembershipPolicyInput("Group", null, "Approved", "GROUP", "Group", Configuration: valid.RootElement);
        Assert.NotNull(MembershipPolicyContractValidator.NormalizeConfiguration(input));
    }

    [Fact]
    public void Group_membership_configuration_rejects_fractional_member_counts()
    {
        using var configuration = JsonDocument.Parse("""{"groupSettings":{"groupType":"Others","minimumNumberOfMembers":2.5,"maximumNumberOfMembers":20,"minimumNumberOfSignatories":1,"minimumShareRequired":1000}}""");
        var input = new MembershipPolicyInput("Group", null, "Approved", "GROUP", "Group", Configuration: configuration.RootElement);
        Assert.Throws<ArgumentException>(() => MembershipPolicyContractValidator.NormalizeConfiguration(input));
    }

    [Fact]
    public void Membership_configuration_rejects_non_boolean_flags()
    {
        using var configuration = JsonDocument.Parse("""{"allowMinors":"yes","fees":[]}""");
        var input = new MembershipPolicyInput("Individual", null, "Draft", "INDIVIDUAL", "Individual", Configuration: configuration.RootElement);
        Assert.Throws<ArgumentException>(() => MembershipPolicyContractValidator.NormalizeConfiguration(input));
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

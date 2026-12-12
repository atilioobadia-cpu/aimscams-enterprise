using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanProvisioningRuleServiceTests
{
    [Theory]
    [InlineData(1, 0)]
    [InlineData(30, 0)]
    [InlineData(31, 1)]
    [InlineData(90, 1)]
    [InlineData(91, -1)]
    public void Match_days_uses_one_configured_category_without_guessing(int daysPastDue, int expectedRange)
    {
        var criteria = new List<LoanProvisioningCriterion>
        {
            new() { Category = "Current", DaysFrom = 0, DaysTo = 30 },
            new() { Category = "Especially Mentioned", DaysFrom = 31, DaysTo = 90 }
        };
        var rule = new LoanProvisioningRule { Criteria = criteria };

        var result = LoanProvisioningRuleService.MatchDays(rule, daysPastDue);

        if (expectedRange < 0) Assert.Null(result);
        else Assert.Same(criteria[expectedRange], result);
    }

    [Fact]
    public void Provision_rounding_is_minor_unit_away_from_zero_and_basis_must_be_explicitly_supported()
    {
        Assert.Equal(3, LoanProvisioningRuleService.CalculateTargetMinorUnits(
            "SCHEDULED_PRINCIPAL_OUTSTANDING", 5, 5000));
        Assert.Throws<InvalidOperationException>(() => LoanProvisioningRuleService.CalculateTargetMinorUnits(
            null, 100, 1000));
        Assert.Throws<InvalidOperationException>(() => LoanProvisioningRuleService.CalculateTargetMinorUnits(
            "UNSUPPORTED", 100, 1000));
    }
}

using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class LoanStatusTransitionValidatorTests
{
    [Theory]
    [InlineData("APPROVED", "ACTIVE")]
    [InlineData("ACTIVE", "CLOSED")]
    [InlineData("ACTIVE", "WRITTEN_OFF")]
    [InlineData("DELINQUENT", "CLOSED")]
    public void Financial_status_changes_require_posting_workflow(string current, string target)
    {
        Assert.NotNull(LoanStatusTransitionValidator.Validate(current, target));
    }

    [Fact]
    public void Pending_account_can_be_approved_without_moving_money()
    {
        Assert.Null(LoanStatusTransitionValidator.Validate("NEW", "APPROVED"));
    }
}

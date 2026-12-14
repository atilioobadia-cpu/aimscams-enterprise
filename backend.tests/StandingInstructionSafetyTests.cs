using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class StandingInstructionSafetyTests
{
    [Theory]
    [InlineData("daily", 2, "2026-12-14", "2026-12-16")]
    [InlineData("weekly", 1, "2026-12-14", "2026-12-21")]
    [InlineData("monthly", 1, "2026-01-31", "2026-02-28")]
    public void Next_date_uses_saved_frequency_and_interval(
        string frequency, int interval, string current, string expected)
    {
        var result = StandingInstructionExecutionService.NextDate(
            DateOnly.Parse(current), frequency, interval);

        Assert.Equal(DateOnly.Parse(expected), result);
    }

    [Fact]
    public void Unsupported_frequency_is_rejected()
    {
        Assert.Throws<InvalidOperationException>(() =>
            StandingInstructionExecutionService.NextDate(new DateOnly(2026, 1, 1), "quarterly", 1));
    }

    [Fact]
    public void Invalid_interval_is_rejected()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            StandingInstructionExecutionService.NextDate(new DateOnly(2026, 1, 1), "monthly", 0));
    }
}

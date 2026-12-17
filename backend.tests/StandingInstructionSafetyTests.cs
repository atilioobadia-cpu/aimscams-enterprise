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
    [Theory]
    [InlineData(null, true)]
    [InlineData("POSTED", true)]
    [InlineData("DRAFT", false)]
    [InlineData("PENDING_APPROVAL", false)]
    [InlineData("REJECTED", false)]
    [InlineData("REVERSED", false)]
    public void Next_period_waits_for_previous_transaction_to_post(string? status, bool expected)
    {
        Assert.Equal(expected, StandingInstructionExecutionService.CanStartNextPeriod(status));
    }

    [Fact]
    public void Migration_sentinel_values_are_not_executable()
    {
        var instruction = new StandingInstruction
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            LoanAccountId = Guid.NewGuid(),
            BranchId = Guid.Empty,
            CreatedByUserId = Guid.Empty,
            AmountMinorUnits = 0,
            Frequency = "Monthly",
            Interval = 1,
            NextExecutionDate = default,
            SourceSavingsAccountId = Guid.Empty,
            ConsentReference = "",
            PrincipalLedgerId = Guid.Empty,
            LastExecutionIdempotencyKey = ""
        };

        Assert.False(StandingInstructionExecutionService.HasCompleteExecutionConfiguration(instruction));
    }

    [Fact]
    public void Complete_standing_instruction_configuration_is_executable()
    {
        var instruction = new StandingInstruction
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            LoanAccountId = Guid.NewGuid(),
            BranchId = Guid.NewGuid(),
            CreatedByUserId = Guid.NewGuid(),
            AmountMinorUnits = 1,
            Frequency = "Monthly",
            Interval = 1,
            NextExecutionDate = new DateOnly(2026, 12, 14),
            SourceSavingsAccountId = Guid.NewGuid(),
            ConsentReference = "consent",
            PrincipalLedgerId = Guid.NewGuid()
        };

        Assert.True(StandingInstructionExecutionService.HasCompleteExecutionConfiguration(instruction));
    }

}

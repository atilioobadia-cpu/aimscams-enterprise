namespace Aimscams.Enterprise.Api.Access;

public sealed class StandingInstructionExecutionService
{
    public Task<int> ExecuteAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        throw new InvalidOperationException(
            "Standing instruction execution is unavailable until repayment posting is implemented and verified.");
    }
}

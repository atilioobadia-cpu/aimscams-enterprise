using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class StandingInstructionSafetyTests
{
    [Fact]
    public async Task Execution_is_rejected_without_recording_a_payment()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institutionId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var instruction = new StandingInstruction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanAccountId = loanId,
            Status = "Active"
        };
        db.LoanAccounts.Add(new LoanAccount { Id = loanId, InstitutionId = institutionId, Status = "ACTIVE" });
        db.StandingInstructions.Add(instruction);
        await db.SaveChangesAsync();

        var service = new StandingInstructionExecutionService();
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.ExecuteAsync(institutionId, CancellationToken.None));

        Assert.Equal(0, instruction.ExecutionCount);
        Assert.Null(instruction.LastExecutedAt);
    }
}

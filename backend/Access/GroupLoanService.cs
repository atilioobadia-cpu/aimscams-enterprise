using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record GroupLoanRequest(Guid ProductId, decimal LoanAmountPerMember, int TenureMonths);

/// <summary>
/// Group lending support: creates joint-liability loans for all members of a group.
/// Each member gets an individual LoanAccount linked to the group via GroupId, with
/// IsJointLiability=true, so the whole group is liable for each loan.
/// </summary>
public sealed class GroupLoanService(EnterpriseDbContext db, TimeProvider clock)
{
    public sealed record GroupLoanResult(Guid GroupId, int LoansCreated, IReadOnlyList<Guid> LoanAccountIds);

    public async Task<GroupLoanResult> CreateGroupLoanAsync(
        Guid institutionId, Guid groupId, Guid productId, decimal loanAmountPerMember,
        int tenureMonths, Guid loanOfficerId, string loanOfficerName, Guid actorUserId,
        CancellationToken cancellationToken)
    {
        var group = await db.Set<MemberGroup>().AsNoTracking()
            .FirstOrDefaultAsync(g => g.Id == groupId && g.InstitutionId == institutionId, cancellationToken);
        if (group is null) throw new ArgumentException("Group not found.");

        var members = await db.Set<GroupMember>().AsNoTracking()
            .Where(gm => gm.GroupId == groupId && gm.InstitutionId == institutionId && gm.Status == "ACTIVE")
            .Select(gm => gm.ClientId)
            .ToListAsync(cancellationToken);
        if (members.Count == 0) throw new ArgumentException("Group has no active members.");

        var product = await db.Set<LoanProduct>().AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == productId && p.InstitutionId == institutionId, cancellationToken);
        if (product is null) throw new ArgumentException("Loan product not found.");

        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == institutionId && members.Contains(c.Id))
            .ToListAsync(cancellationToken);

        var now = clock.GetUtcNow();
        var createdIds = new List<Guid>();
        foreach (var client in clients)
        {
            var loan = new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                GroupId = groupId,
                IsJointLiability = true,
                ClientId = client.Id,
                MemberName = client.FullName,
                ProductId = productId,
                ProductName = product.Name,
                LoanOfficerId = loanOfficerId,
                LoanOfficerName = loanOfficerName,
                Status = "Disbursed",
                Tenure = tenureMonths,
                TenureUnit = "Months",
                LoanAmount = loanAmountPerMember,
                Balance = loanAmountPerMember,
                DisbursedPrincipalMinorUnits = (long)(loanAmountPerMember * 100),
                CreatedAt = now
            };
            db.LoanAccounts.Add(loan);
            createdIds.Add(loan.Id);
        }

        db.AuditEvents.Add(AuditEvent.Record(institutionId, actorUserId,
            "group-loan-created", "success", "group-loan-service", now,
            "MemberGroup", groupId.ToString()));
        await db.SaveChangesAsync(cancellationToken);

        return new GroupLoanResult(groupId, createdIds.Count, createdIds);
    }

    public async Task<IReadOnlyList<LoanAccount>> GetGroupLoansAsync(
        Guid institutionId, Guid groupId, CancellationToken cancellationToken)
    {
        return await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.GroupId == groupId)
            .ToListAsync(cancellationToken);
    }
}
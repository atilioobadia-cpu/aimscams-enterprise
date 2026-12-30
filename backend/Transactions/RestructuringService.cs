using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Transactions;

public sealed class RestructuringApplication
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public Guid? RequestedByUserId { get; set; }
    public Guid? ApprovedByUserId { get; set; }
    public string Status { get; set; } = "Pending"; // Pending/Approved/Rejected/Posted
    public string Reason { get; set; } = "";
    public int OriginalTenure { get; set; }
    public int NewTenure { get; set; }
    public string TenureUnit { get; set; } = "Months";
    public decimal? NewInterestRate { get; set; }
    public long OutstandingPrincipalMinorUnits { get; set; }
    public long OutstandingInterestMinorUnits { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ApprovedAt { get; set; }
    public DateTimeOffset? PostedAt { get; set; }
    public string? Error { get; set; }
}

public sealed class RestructuringService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<RestructuringApplication> CreateAsync(
        Guid institutionId, Guid loanAccountId, int newTenure, string tenureUnit,
        decimal? newInterestRate, string reason, Guid requestedByUserId, CancellationToken cancellationToken)
    {
        var loan = await db.LoanAccounts.SingleOrDefaultAsync(
            l => l.Id == loanAccountId && l.InstitutionId == institutionId, cancellationToken);
        if (loan is null) throw new InvalidOperationException("Loan account not found.");

        var app = new RestructuringApplication
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanAccountId = loanAccountId,
            RequestedByUserId = requestedByUserId,
            Status = "Pending",
            Reason = reason,
            OriginalTenure = loan.Tenure,
            NewTenure = newTenure,
            TenureUnit = tenureUnit,
            NewInterestRate = newInterestRate,
            OutstandingPrincipalMinorUnits = loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits,
            OutstandingInterestMinorUnits = loan.AccruedInterestMinorUnits,
            CreatedAt = clock.GetUtcNow()
        };
        db.Set<RestructuringApplication>().Add(app);
        await db.SaveChangesAsync(cancellationToken);
        return app;
    }

    public async Task<IReadOnlyList<RestructuringApplication>> GetPendingAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.Set<RestructuringApplication>().AsNoTracking()
            .Where(r => r.InstitutionId == institutionId && r.Status == "Pending")
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<RestructuringApplication>> GetPendingAsync(BranchScope scope, CancellationToken cancellationToken)
    {
        if (scope.InstitutionWide) return await GetPendingAsync(scope.InstitutionId, cancellationToken);
        return await (from r in db.Set<RestructuringApplication>().AsNoTracking()
                      join l in db.LoanAccounts.AsNoTracking() on r.LoanAccountId equals l.Id
                      where r.InstitutionId == scope.InstitutionId && l.InstitutionId == scope.InstitutionId &&
                            r.Status == "Pending" && l.BranchId.HasValue && scope.BranchIds.Contains(l.BranchId.Value)
                      orderby r.CreatedAt descending
                      select r).ToListAsync(cancellationToken);
    }

    public async Task<(bool Success, string? Error)> ApproveAsync(
        BranchScope scope, Guid applicationId, CancellationToken cancellationToken)
    {
        var app = await db.Set<RestructuringApplication>().AsNoTracking()
            .SingleOrDefaultAsync(r => r.Id == applicationId && r.InstitutionId == scope.InstitutionId, cancellationToken);
        if (app is null) return (false, "Application not found.");
        if (!scope.InstitutionWide)
        {
            var loan = await db.LoanAccounts.AsNoTracking()
                .SingleOrDefaultAsync(l => l.Id == app.LoanAccountId && l.InstitutionId == scope.InstitutionId, cancellationToken);
            if (loan is null || !scope.Allows(loan.BranchId))
                return (false, "The loan account is outside your granted branch scope.");
        }
        return await ApproveAsync(scope.InstitutionId, applicationId, scope.UserId, cancellationToken);
    }

    public async Task<(bool Success, string? Error)> ApproveAsync(
        Guid institutionId, Guid applicationId, Guid approvedByUserId, CancellationToken cancellationToken)
    {
        var app = await db.Set<RestructuringApplication>()
            .SingleOrDefaultAsync(r => r.Id == applicationId && r.InstitutionId == institutionId, cancellationToken);
        if (app is null) return (false, "Application not found.");
        if (app.Status != "Pending") return (false, "Application is not pending.");
        if (app.RequestedByUserId == approvedByUserId) return (false, "Requester cannot approve their own restructuring.");

        // Policy validation: new tenure must be positive
        if (app.NewTenure <= 0) return (false, "New tenure must be positive.");

        // Restructuring posting requires approved policy for interest treatment, fees, eligibility.
        // Fail closed: approve the application but block posting until policy is configured.
        app.Status = "Approved";
        app.ApprovedByUserId = approvedByUserId;
        app.ApprovedAt = clock.GetUtcNow();
        app.Error = "Approved. Actual restructuring posting (schedule regeneration + GL) requires approved Finance policy for interest treatment and fees.";
        await db.SaveChangesAsync(cancellationToken);
        return (true, app.Error);
    }

    public async Task<IReadOnlyList<RestructuringApplication>> GetHistoryAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.Set<RestructuringApplication>().AsNoTracking()
            .Where(r => r.InstitutionId == institutionId)
            .OrderByDescending(r => r.CreatedAt)
            .Take(50)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<RestructuringApplication>> GetHistoryAsync(BranchScope scope, CancellationToken cancellationToken)
    {
        if (scope.InstitutionWide) return await GetHistoryAsync(scope.InstitutionId, cancellationToken);
        return await (from r in db.Set<RestructuringApplication>().AsNoTracking()
                      join l in db.LoanAccounts.AsNoTracking() on r.LoanAccountId equals l.Id
                      where r.InstitutionId == scope.InstitutionId && l.InstitutionId == scope.InstitutionId &&
                            l.BranchId.HasValue && scope.BranchIds.Contains(l.BranchId.Value)
                      orderby r.CreatedAt descending
                      select r).Take(50).ToListAsync(cancellationToken);
    }
}

using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Transactions;

public sealed record CreateRestructuringRequest(
    Guid LoanAccountId,
    int NewTenure,
    string TenureUnit,
    decimal? NewInterestRate,
    string Reason);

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
    public uint Version { get; set; }
}

public sealed class RestructuringService(EnterpriseDbContext db, TimeProvider clock)
{
    private static readonly Dictionary<string, string> AllowedTenureUnits = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Days"] = "Days",
        ["Weeks"] = "Weeks",
        ["Months"] = "Months",
        ["Years"] = "Years",
    };

    private static readonly HashSet<string> EligibleStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "ACTIVE",
        "DISBURSED",
        "DELINQUENT",
        "OVERDUE",
    };

    public async Task<RestructuringApplication> CreateAsync(
        Guid institutionId, Guid loanAccountId, int newTenure, string tenureUnit,
        decimal? newInterestRate, string reason, Guid requestedByUserId, CancellationToken cancellationToken)
    {
        if (newTenure is <= 0 or > 600)
            throw new ArgumentException("New tenure must be between 1 and 600.");

        if (string.IsNullOrWhiteSpace(tenureUnit) || !AllowedTenureUnits.TryGetValue(tenureUnit.Trim(), out var normalizedUnit))
            throw new ArgumentException("Tenure unit must be Days, Weeks, Months, or Years.");

        if (newInterestRate is < 0m or > 100m)
            throw new ArgumentException("New interest rate must be between 0% and 100%.");

        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length > 512)
            throw new ArgumentException("Provide a restructuring reason up to 512 characters.");

        var loan = await db.LoanAccounts.SingleOrDefaultAsync(
            l => l.Id == loanAccountId && l.InstitutionId == institutionId, cancellationToken);
        if (loan is null) throw new InvalidOperationException("Loan account not found.");

        if (!EligibleStatuses.Contains(loan.Status ?? ""))
            throw new InvalidOperationException("Only active, disbursed, or delinquent loans can be restructured.");

        var outstandingPrincipal = loan.DisbursedPrincipalMinorUnits > 0
            ? loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits
            : (long)Math.Round(loan.Balance * 100m, MidpointRounding.AwayFromZero);
        if (outstandingPrincipal <= 0)
            throw new InvalidOperationException("Loan has no positive outstanding principal to restructure.");

        var hasPending = await db.Set<RestructuringApplication>().AsNoTracking()
            .AnyAsync(r => r.InstitutionId == institutionId && r.LoanAccountId == loanAccountId && r.Status == "Pending", cancellationToken);
        if (hasPending)
            throw new InvalidOperationException("A restructuring application is already pending for this loan.");

        var app = new RestructuringApplication
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanAccountId = loanAccountId,
            RequestedByUserId = requestedByUserId,
            Status = "Pending",
            Reason = reason.Trim(),
            OriginalTenure = loan.Tenure,
            NewTenure = newTenure,
            TenureUnit = normalizedUnit,
            NewInterestRate = newInterestRate,
            OutstandingPrincipalMinorUnits = outstandingPrincipal,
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
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            db.ChangeTracker.Clear();
            return (false, "This restructuring application was modified by another request. Refresh and try again.");
        }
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

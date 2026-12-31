using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record DormancyEvaluationResult(int MarkedInactive, int MarkedDormant);

public sealed record SavingsReactivationRequest(string Reason);

public sealed class SavingsDormancyService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<DormancyEvaluationResult> EvaluateDormancyAsync(
        Guid institutionId, DateOnly asOfDate, Guid actorUserId, CancellationToken cancellationToken)
    {
        var policyDormantDays = await db.MembershipPolicies.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId && p.DormantDays > 0)
            .Select(p => (int?)p.DormantDays)
            .FirstOrDefaultAsync(cancellationToken) ?? 365;

        var products = await db.SavingsProducts.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId)
            .ToDictionaryAsync(p => p.Id, cancellationToken);

        var accounts = await db.SavingsAccounts
            .Where(a => a.InstitutionId == institutionId && a.Status == "Active")
            .ToListAsync(cancellationToken);

        int markedInactive = 0;
        int markedDormant = 0;

        foreach (var account in accounts)
        {
            products.TryGetValue(account.ProductId, out var product);
            var dormantDays = product?.DormantDays is > 0 ? product.DormantDays.Value : policyDormantDays;
            var inactiveDays = product?.InactiveDays is > 0 ? product.InactiveDays.Value : Math.Max(30, dormantDays / 2);

            var lastActivity = account.LastActivityDate ?? DateOnly.FromDateTime(account.CreatedAt.UtcDateTime);
            var elapsedDays = asOfDate.DayNumber - lastActivity.DayNumber;
            if (elapsedDays >= dormantDays && account.DormancyStatus != "DORMANT")
            {
                account.DormancyStatus = "DORMANT";
                account.DormantSince = asOfDate;
                markedDormant++;
            }
            else if (elapsedDays >= inactiveDays && elapsedDays < dormantDays && account.DormancyStatus == "ACTIVE")
            {
                account.DormancyStatus = "INACTIVE";
                markedInactive++;
            }
        }

        if (markedInactive > 0 || markedDormant > 0)
        {
            db.AuditEvents.Add(AuditEvent.Record(
                institutionId, actorUserId, "savings-dormancy-evaluated", "success", "savings-dormancy-service",
                clock.GetUtcNow(), "SavingsAccount", asOfDate.ToString("yyyy-MM-dd"),
                $"Marked {markedInactive} inactive, {markedDormant} dormant."));
        }
        await db.SaveChangesAsync(cancellationToken);
        return new DormancyEvaluationResult(markedInactive, markedDormant);
    }

    public async Task<(bool Success, string? Error, int StatusCode)> ReactivateAsync(
        BranchScope scope, Guid savingsAccountId, string reason, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(reason))
            return (false, "Provide a reason for reactivating the savings account.", 400);

        var account = await db.SavingsAccounts.SingleOrDefaultAsync(
            a => a.Id == savingsAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (account is null)
            return (false, "Savings account not found.", 404);

        var branchId = account.BranchId ?? await db.Clients.AsNoTracking()
            .Where(c => c.Id == account.ClientId && c.InstitutionId == scope.InstitutionId)
            .Select(c => c.BranchId)
            .FirstOrDefaultAsync(cancellationToken);
        if (branchId is { } resolved && !scope.Allows(resolved))
            return (false, "Savings account is outside your granted branch scope.", 403);

        if (account.DormancyStatus == "ACTIVE")
            return (false, "Savings account is already active.", 409);

        var now = clock.GetUtcNow();
        account.DormancyStatus = "ACTIVE";
        account.DormantSince = null;
        account.LastActivityDate = DateOnly.FromDateTime(now.UtcDateTime);
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "savings-account-reactivated", "success", "savings-dormancy-service",
            now, "SavingsAccount", account.Id.ToString(), reason.Trim()));
        await db.SaveChangesAsync(cancellationToken);
        return (true, null, 200);
    }
}

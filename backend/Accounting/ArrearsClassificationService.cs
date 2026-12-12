using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class ArrearsClassificationRecord
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public DateOnly AsOfDate { get; set; }
    public int OverdueDays { get; set; }
    public string Classification { get; set; } = "Current"; // Current/Watch/Substandard/Doubtful/Loss
    public DateTimeOffset ClassifiedAt { get; set; }
}

public sealed class ArrearsClassificationService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<int> ClassifyAsync(Guid institutionId, DateOnly asOfDate, CancellationToken cancellationToken)
    {
        var loans = await db.LoanAccounts
            .Where(l => l.InstitutionId == institutionId && (l.Status == "ACTIVE" || l.Status == "DELINQUENT"))
            .ToListAsync(cancellationToken);

        int count = 0;
        foreach (var loan in loans)
        {
            var overdueDays = loan.OverdueDays;
            var classification = overdueDays switch
            {
                0 => "Current",
                <= 30 => "Watch",
                <= 90 => "Substandard",
                <= 180 => "Doubtful",
                _ => "Loss"
            };

            // Avoid duplicate for same date
            var exists = await db.Set<ArrearsClassificationRecord>().AnyAsync(
                r => r.InstitutionId == institutionId && r.LoanAccountId == loan.Id && r.AsOfDate == asOfDate,
                cancellationToken);
            if (exists) continue;

            db.Set<ArrearsClassificationRecord>().Add(new ArrearsClassificationRecord
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                LoanAccountId = loan.Id,
                AsOfDate = asOfDate,
                OverdueDays = overdueDays,
                Classification = classification,
                ClassifiedAt = clock.GetUtcNow()
            });
            count++;
        }

        await db.SaveChangesAsync(cancellationToken);
        return count;
    }

    public async Task<IReadOnlyList<ArrearsClassificationRecord>> GetHistoryAsync(
        Guid institutionId, Guid? loanAccountId, CancellationToken cancellationToken)
    {
        var query = db.Set<ArrearsClassificationRecord>().AsNoTracking()
            .Where(r => r.InstitutionId == institutionId);
        if (loanAccountId.HasValue) query = query.Where(r => r.LoanAccountId == loanAccountId.Value);
        return await query.OrderByDescending(r => r.AsOfDate).Take(100).ToListAsync(cancellationToken);
    }
}

using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record TransactionLine(
    string TransactionNumber,
    string TransactionDate,
    string AccountNumber,
    string ClientName,
    string TransactionType,
    long AmountMinorUnits,
    string Channel,
    string Status);

public sealed record TransactionReportView(IReadOnlyList<TransactionLine> Lines);

public sealed class TransactionReportService(EnterpriseDbContext db)
{
    public async Task<TransactionReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var transactions = await db.FinancialTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == institutionId)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(ct);

        var lines = transactions.Select(t => new TransactionLine(
            t.Id.ToString("N")[..8],
            t.CreatedAt.ToString("yyyy-MM-dd"),
            t.Number,
            t.Narration ?? "",
            t.Type ?? "",
            t.AmountMinorUnits,
            t.Channel ?? "",
            t.Status ?? ""
        )).ToList();

        return new TransactionReportView(lines);
    }
}
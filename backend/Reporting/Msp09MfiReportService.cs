using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp09MfiLine(
    string Sector,
    int FemaleCount,
    long FemaleAmountMinorUnits,
    int MaleCount,
    long MaleAmountMinorUnits,
    int TotalCount,
    long TotalAmountMinorUnits);

public sealed record Msp09MfiReportView(IReadOnlyList<Msp09MfiLine> Lines);

public sealed class Msp09MfiReportService(EnterpriseDbContext db)
{
    public async Task<Msp09MfiReportView> GetAsync(Guid institutionId, int year, int quarter, CancellationToken ct)
    {
        var quarterEndMonth = quarter * 3;
        var quarterEndDate = new DateOnly(year, quarterEndMonth, DateTime.DaysInMonth(year, quarterEndMonth));

        var loans = await (from la in db.LoanAccounts.AsNoTracking()
                           join app in db.LoanApplications.AsNoTracking() on la.LoanApplicationId equals app.Id into appJoin
                           from app in appJoin.DefaultIfEmpty()
                           where la.InstitutionId == institutionId && la.CreatedAt.Date <= quarterEndDate.ToDateTime(TimeOnly.MinValue)
                           select new { la, app }).ToListAsync(ct);

        var sectors = loans
            .GroupBy(x => x.app?.EconomicSector ?? "OtherServices")
            .Select(g => new Msp09MfiLine(
                g.Key,
                0, // Female count (no gender data)
                0L,
                g.Count(),
                g.Sum(x => x.la.DisbursedPrincipalMinorUnits),
                g.Count(),
                g.Sum(x => x.la.DisbursedPrincipalMinorUnits)
            ))
            .OrderBy(l => l.Sector)
            .ToList();

        // Add Total row
        sectors.Add(new Msp09MfiLine(
            "Total",
            sectors.Sum(s => s.FemaleCount),
            sectors.Sum(s => s.FemaleAmountMinorUnits),
            sectors.Sum(s => s.MaleCount),
            sectors.Sum(s => s.MaleAmountMinorUnits),
            sectors.Sum(s => s.TotalCount),
            sectors.Sum(s => s.TotalAmountMinorUnits)
        ));

        return new Msp09MfiReportView(sectors);
    }
}
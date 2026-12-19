using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp03MfiLine(
    string Sector,
    int NumberOfBorrowers,
    long TotalOutstandingMinorUnits,
    long CurrentMinorUnits,
    long EsmMinorUnits,
    long SubstandardMinorUnits,
    long DoubtfulMinorUnits,
    long LossMinorUnits,
    long WrittenOffMinorUnits);

public sealed record Msp03MfiReportView(IReadOnlyList<Msp03MfiLine> Lines);

public sealed class Msp03MfiReportService(EnterpriseDbContext db)
{
    public async Task<Msp03MfiReportView> GetAsync(Guid institutionId, int year, int quarter, CancellationToken ct)
    {
        // Calculate quarter end date
        var quarterEndMonth = quarter * 3;
        var quarterEndDate = new DateOnly(year, quarterEndMonth, DateTime.DaysInMonth(year, quarterEndMonth));

        var loans = await (from la in db.LoanAccounts.AsNoTracking()
                           join app in db.LoanApplications.AsNoTracking() on la.LoanApplicationId equals app.Id into appJoin
                           from app in appJoin.DefaultIfEmpty()
                           where la.InstitutionId == institutionId && la.CreatedAt.Date <= quarterEndDate.ToDateTime(TimeOnly.MinValue)
                           select new { la, app }).ToListAsync(ct);

        var sectors = loans
            .GroupBy(x => x.app?.EconomicSector ?? "OtherServices")
            .Select(g => new Msp03MfiLine(
                g.Key,
                g.Count(),
                g.Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                g.Where(x => x.la.OverdueDays <= 0).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                g.Where(x => x.la.OverdueDays > 0 && x.la.OverdueDays <= 30).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                g.Where(x => x.la.OverdueDays > 30 && x.la.OverdueDays <= 60).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                g.Where(x => x.la.OverdueDays > 60 && x.la.OverdueDays <= 90).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                g.Where(x => x.la.OverdueDays > 90).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                0
            ))
            .OrderBy(l => l.Sector)
            .ToList();

        // Add Total row
        sectors.Add(new Msp03MfiLine(
            "Total",
            sectors.Sum(s => s.NumberOfBorrowers),
            sectors.Sum(s => s.TotalOutstandingMinorUnits),
            sectors.Sum(s => s.CurrentMinorUnits),
            sectors.Sum(s => s.EsmMinorUnits),
            sectors.Sum(s => s.SubstandardMinorUnits),
            sectors.Sum(s => s.DoubtfulMinorUnits),
            sectors.Sum(s => s.LossMinorUnits),
            0
        ));

        return new Msp03MfiReportView(sectors);
    }
}
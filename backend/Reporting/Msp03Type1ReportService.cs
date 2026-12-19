using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp03Type1Line(
    string Sector,
    string SubSector,
    int NumberOfBorrowers,
    long TotalOutstandingMinorUnits,
    long CurrentMinorUnits,
    long EsmMinorUnits,
    long SubstandardMinorUnits,
    long DoubtfulMinorUnits,
    long LossMinorUnits,
    long WrittenOffMinorUnits,
    bool IsSubTotal,
    bool IsGrandTotal);

public sealed record Msp03Type1ReportView(IReadOnlyList<Msp03Type1Line> Lines);

public sealed class Msp03Type1ReportService(EnterpriseDbContext db)
{
    public async Task<Msp03Type1ReportView> GetAsync(Guid institutionId, int year, int quarter, CancellationToken ct)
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
            .Select(g => new
            {
                Sector = g.Key,
                SubSector = g.Key,
                NumberOfBorrowers = g.Count(),
                TotalOutstanding = g.Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                Current = g.Where(x => x.la.OverdueDays <= 0).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                Esm = g.Where(x => x.la.OverdueDays > 0 && x.la.OverdueDays <= 30).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                Substandard = g.Where(x => x.la.OverdueDays > 30 && x.la.OverdueDays <= 90).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                Doubtful = g.Where(x => x.la.OverdueDays > 90 && x.la.OverdueDays <= 180).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                Loss = g.Where(x => x.la.OverdueDays > 180).Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                WrittenOff = 0L,
            })
            .OrderBy(s => s.Sector)
            .ToList();

        var lines = new List<Msp03Type1Line>();
        foreach (var s in sectors)
        {
            lines.Add(new Msp03Type1Line(s.Sector, s.SubSector, s.NumberOfBorrowers, s.TotalOutstanding, s.Current, s.Esm, s.Substandard, s.Doubtful, s.Loss, s.WrittenOff, false, false));
            lines.Add(new Msp03Type1Line(s.Sector, "", 0, 0, 0, 0, 0, 0, 0, 0, true, false)); // Sub Total placeholder
            // Actually, let's make Sub Total a real row with the same values
        }

        // Rebuild properly
        lines.Clear();
        foreach (var s in sectors)
        {
            lines.Add(new Msp03Type1Line(s.Sector, s.SubSector, s.NumberOfBorrowers, s.TotalOutstanding, s.Current, s.Esm, s.Substandard, s.Doubtful, s.Loss, s.WrittenOff, false, false));
            lines.Add(new Msp03Type1Line(s.Sector, "Sub Total", s.NumberOfBorrowers, s.TotalOutstanding, s.Current, s.Esm, s.Substandard, s.Doubtful, s.Loss, s.WrittenOff, true, false));
        }

        // Grand Total
        lines.Add(new Msp03Type1Line("Grand Total", "", sectors.Sum(s => s.NumberOfBorrowers), sectors.Sum(s => s.TotalOutstanding), sectors.Sum(s => s.Current), sectors.Sum(s => s.Esm), sectors.Sum(s => s.Substandard), sectors.Sum(s => s.Doubtful), sectors.Sum(s => s.Loss), 0, false, true));

        return new Msp03Type1ReportView(lines);
    }
}
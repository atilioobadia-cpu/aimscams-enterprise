using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp05Line(
    string Sector,
    string SubSector,
    int FemaleCount,
    long FemaleAmountMinorUnits,
    int MaleCount,
    long MaleAmountMinorUnits,
    int TotalCount,
    long TotalAmountMinorUnits,
    bool IsSubTotal,
    bool IsGrandTotal);

public sealed record Msp05ReportView(IReadOnlyList<Msp05Line> Lines);

public sealed class Msp05ReportService(EnterpriseDbContext db)
{
    public async Task<Msp05ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var loans = await (from la in db.LoanAccounts.AsNoTracking()
                           join app in db.LoanApplications.AsNoTracking() on la.LoanApplicationId equals app.Id into appJoin
                           from app in appJoin.DefaultIfEmpty()
                           where la.InstitutionId == institutionId && la.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue)
                           select new { la, app }).ToListAsync(ct);

        var sectors = loans
            .GroupBy(x => x.app?.EconomicSector ?? "OtherServices")
            .Select(g => new
            {
                Sector = g.Key,
                SubSector = g.Key,
                FemaleCount = 0,
                FemaleAmount = 0L,
                MaleCount = g.Count(),
                MaleAmount = g.Sum(x => x.la.DisbursedPrincipalMinorUnits),
                TotalCount = g.Count(),
                TotalAmount = g.Sum(x => x.la.DisbursedPrincipalMinorUnits),
            })
            .OrderBy(s => s.Sector)
            .ToList();

        var lines = new List<Msp05Line>();
        foreach (var s in sectors)
        {
            lines.Add(new Msp05Line(s.Sector, s.SubSector, s.FemaleCount, s.FemaleAmount, s.MaleCount, s.MaleAmount, s.TotalCount, s.TotalAmount, false, false));
            lines.Add(new Msp05Line(s.Sector, "Sub Total", s.FemaleCount, s.FemaleAmount, s.MaleCount, s.MaleAmount, s.TotalCount, s.TotalAmount, true, false));
        }

        lines.Add(new Msp05Line("Grand Total", "", sectors.Sum(s => s.FemaleCount) + sectors.Sum(s => s.MaleCount), sectors.Sum(s => s.FemaleAmount) + sectors.Sum(s => s.MaleAmount), sectors.Sum(s => s.MaleCount), sectors.Sum(s => s.MaleAmount), sectors.Sum(s => s.TotalCount), sectors.Sum(s => s.TotalAmount), false, true));

        return new Msp05ReportView(lines);
    }
}
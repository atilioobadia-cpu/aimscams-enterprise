using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp06Line(
    string RelatedParty,
    int NumberOfLoans,
    long LoanAmountMinorUnits,
    long GuaranteeAmountMinorUnits);

public sealed record Msp06ReportView(IReadOnlyList<Msp06Line> Lines);

public sealed class Msp06ReportService(EnterpriseDbContext db)
{
    public async Task<Msp06ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var loans = await (from la in db.LoanAccounts.AsNoTracking()
                           join app in db.LoanApplications.AsNoTracking() on la.LoanApplicationId equals app.Id into appJoin
                           from app in appJoin.DefaultIfEmpty()
                           where la.InstitutionId == institutionId && la.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue)
                           select new { la, app }).ToListAsync(ct);

        var groups = loans
            .Where(x => !string.IsNullOrEmpty(x.app?.InsiderRelationship) && x.app.InsiderRelationship != "None")
            .GroupBy(x => x.app!.InsiderRelationship)
            .Select(g => new Msp06Line(
                g.Key,
                g.Count(),
                g.Sum(x => x.la.DisbursedPrincipalMinorUnits - x.la.RepaidPrincipalMinorUnits),
                0
            ))
            .OrderBy(l => l.RelatedParty)
            .ToList();

        // Add Total row
        groups.Add(new Msp06Line(
            "Total",
            groups.Sum(l => l.NumberOfLoans),
            groups.Sum(l => l.LoanAmountMinorUnits),
            0
        ));

        return new Msp06ReportView(groups);
    }
}
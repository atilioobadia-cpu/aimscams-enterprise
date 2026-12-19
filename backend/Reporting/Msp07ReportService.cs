using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp07Line(
    string GeographicalArea,
    int NumberOfBranches,
    int EmployeesUpTo35Female,
    int EmployeesUpTo35Male,
    int EmployeesAbove35Female,
    int EmployeesAbove35Male,
    int BorrowersUpTo35Female,
    int BorrowersUpTo35Male,
    int BorrowersAbove35Female,
    int BorrowersAbove35Male,
    int LoansUpTo35Female,
    int LoansUpTo35Male,
    int LoansAbove35Female,
    int LoansAbove35Male,
    long OutstandingUpTo35FemaleMinorUnits,
    long OutstandingUpTo35MaleMinorUnits,
    long OutstandingAbove35FemaleMinorUnits,
    long OutstandingAbove35MaleMinorUnits,
    bool IsSubBranch,
    bool IsGrandTotal);

public sealed record Msp07ReportView(IReadOnlyList<Msp07Line> Lines);

public sealed class Msp07ReportService(EnterpriseDbContext db)
{
    public async Task<Msp07ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId && b.IsActive)
            .ToListAsync(ct);

        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var lines = new List<Msp07Line>();

        foreach (var branch in branches.OrderBy(b => b.Region).ThenBy(b => b.Name))
        {
            var branchLoans = loans.Where(l => l.BranchId == branch.Id).ToList();
            var upTo35Female = branchLoans.Count(l => l.MemberName.Contains("Female")); // placeholder
            var upTo35Male = branchLoans.Count(l => l.MemberName.Contains("Male")); // placeholder

            lines.Add(new Msp07Line(
                branch.Name,
                1,
                0, 0, 0, 0, // employees (not tracked)
                branchLoans.Count, 0, 0, 0, // borrowers (gender not tracked)
                branchLoans.Count, 0, 0, 0, // loans
                branchLoans.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits), 0, 0, 0,
                true, false
            ));
        }

        // Grand Total
        lines.Add(new Msp07Line(
            "Grand Total",
            branches.Count,
            0, 0, 0, 0,
            loans.Count, 0, 0, 0,
            loans.Count, 0, 0, 0,
            loans.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits), 0, 0, 0,
            false, true
        ));

        return new Msp07ReportView(lines);
    }
}
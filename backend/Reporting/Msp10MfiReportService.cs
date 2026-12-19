using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp10MfiLine(
    string GeographicalArea,
    int NumberOfBranches,
    int EmployeesUpTo35Female,
    int EmployeesUpTo35Male,
    int EmployeesAbove35Female,
    int EmployeesAbove35Male,
    long CompulsorySavingsMinorUnits,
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
    bool IsRegion,
    bool IsGrandTotal);

public sealed record Msp10MfiReportView(IReadOnlyList<Msp10MfiLine> Lines);

public sealed class Msp10MfiReportService(EnterpriseDbContext db)
{
    public async Task<Msp10MfiReportView> GetAsync(Guid institutionId, int year, int quarter, CancellationToken ct)
    {
        var quarterEndMonth = quarter * 3;
        var quarterEndDate = new DateOnly(year, quarterEndMonth, DateTime.DaysInMonth(year, quarterEndMonth));

        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId && b.IsActive)
            .ToListAsync(ct);

        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= quarterEndDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var lines = new List<Msp10MfiLine>();

        foreach (var branch in branches.OrderBy(b => b.Region).ThenBy(b => b.Name))
        {
            var branchLoans = loans.Where(l => l.BranchId == branch.Id).ToList();

            lines.Add(new Msp10MfiLine(
                branch.Name,
                1,
                0, 0, 0, 0, // employees
                0, // compulsory savings
                branchLoans.Count, 0, 0, 0, // borrowers
                branchLoans.Count, 0, 0, 0, // loans
                branchLoans.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits), 0, 0, 0,
                false, false
            ));
        }

        // Grand Total
        lines.Add(new Msp10MfiLine(
            "Grand Total",
            branches.Count,
            0, 0, 0, 0,
            0,
            loans.Count, 0, 0, 0,
            loans.Count, 0, 0, 0,
            loans.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits), 0, 0, 0,
            false, true
        ));

        return new Msp10MfiReportView(lines);
    }
}
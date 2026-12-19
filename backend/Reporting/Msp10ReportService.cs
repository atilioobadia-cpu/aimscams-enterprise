using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp10Line(
    int SerialNumber,
    string Particulars,
    long Number);

public sealed record Msp10ReportView(IReadOnlyList<Msp10Line> Lines);

public sealed class Msp10ReportService(EnterpriseDbContext db)
{
    public async Task<Msp10ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        // MSP10 is a complaint report - complaints are manually tracked
        // Auto-calculated: Unresolved = Beginning + New - Resolved by institution - Resolved by others
        var beginning = 0L;
        var newComplaints = 0L;
        var resolvedByInstitution = 0L;
        var resolvedByOthers = 0L;
        var unresolvedReferredToTcdc = 0L;
        var unresolvedReferredToCourts = 0L;
        var unresolved = beginning + newComplaints - resolvedByInstitution - resolvedByOthers;

        var lines = new List<Msp10Line>
        {
            new(1, "Number of complaints at the beginning of the Month", beginning),
            new(2, "New complaints received during the month", newComplaints),
            new(3, "Complaints resolved during the month by the institution", resolvedByInstitution),
            new(4, "Complaints resolved during the month by other parties (eg Courts, TCDC)", resolvedByOthers),
            new(5, "Unresolved complaints at the end of the month (1+2-3-4)", unresolved),
            new(6, "Unresolved complaints referred to TCDC", unresolvedReferredToTcdc),
            new(7, "Unresolved complaints referred to Courts", unresolvedReferredToCourts),
        };

        return new Msp10ReportView(lines);
    }
}
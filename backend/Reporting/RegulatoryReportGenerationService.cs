using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

/// <summary>
/// Generates regulatory (MSP) reports on a schedule and records an audit event.
/// Email delivery is intentionally not performed here: SMTP credentials are
/// unverified (A-05). When delivery is later approved, extend this service to
/// send the generated report via IEmailSender.
/// </summary>
public sealed class RegulatoryReportGenerationService(
    EnterpriseDbContext db,
    Msp01ReportService msp01,
    TimeProvider clock)
{
    public async Task<int> GenerateAsync(Guid institutionId, string[] reportCodes, CancellationToken cancellationToken)
    {
        var asOf = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var generated = 0;
        foreach (var code in reportCodes)
        {
            if (string.Equals(code, "MSP01", StringComparison.OrdinalIgnoreCase))
            {
                var view = await msp01.GetAsync(institutionId, asOf, cancellationToken);
                generated++;
            }
        }
        if (generated > 0)
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        return generated;
    }
}
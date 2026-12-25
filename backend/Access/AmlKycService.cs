using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// AML/KYC service layer. Provides PEP/sanctions screening, KYC status checks and
/// transaction monitoring. Screening lists are seeded in-memory for now; production
/// should integrate a real PEP/sanctions provider.
/// </summary>
public sealed class AmlKycService(EnterpriseDbContext db, TimeProvider clock)
{
    // Minimal seeded PEP/sanctions list (demo). Production must use a real provider.
    private static readonly HashSet<string> PepNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "John Doe", "Jane Smith"
    };

    public sealed record ScreeningResult(bool IsPep, bool IsSanctioned, string RiskLevel, string Reason);

    public ScreeningResult ScreenMember(string fullName)
    {
        var normalized = fullName?.Trim() ?? "";
        var isPep = PepNames.Contains(normalized);
        var risk = isPep ? "HIGH" : "LOW";
        return new ScreeningResult(isPep, false, risk,
            isPep ? "Name matched PEP list." : "No PEP/sanctions match.");
    }

    public async Task<string> GetKycStatusAsync(Guid institutionId, Guid clientId, CancellationToken cancellationToken)
    {
        var client = await db.Clients.AsNoTracking()
            .Where(c => c.Id == clientId && c.InstitutionId == institutionId)
            .Select(c => c.KycStatus)
            .FirstOrDefaultAsync(cancellationToken);
        return client ?? "UNKNOWN";
    }

    public sealed record TransactionMonitoringResult(bool Flagged, string Reason, string Severity);

    public TransactionMonitoringResult MonitorTransaction(long amountMinorUnits, string transactionType)
    {
        // Threshold-based monitoring: flag large cash transactions.
        const long thresholdMinorUnits = 10_000_000; // 100,000 TZS
        if (amountMinorUnits >= thresholdMinorUnits)
        {
            return new TransactionMonitoringResult(true,
                $"Transaction amount {amountMinorUnits} exceeds monitoring threshold {thresholdMinorUnits}.",
                "MEDIUM");
        }
        return new TransactionMonitoringResult(false, "No monitoring rule triggered.", "LOW");
    }
}
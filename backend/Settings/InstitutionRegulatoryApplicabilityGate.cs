using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed record InstitutionRegulatoryApplicability(
    bool Enabled,
    IReadOnlyList<string> MissingOrUnverifiedAttributes);

public sealed class InstitutionRegulatoryApplicabilityGate(EnterpriseDbContext db)
{
    public async Task<InstitutionRegulatoryApplicability> GetAsync(
        Guid institutionId,
        CancellationToken cancellationToken)
    {
        var facts = await db.InstitutionRegulatoryFacts.AsNoTracking()
            .Where(fact => fact.InstitutionId == institutionId)
            .Select(fact => new { fact.AttributeCode, fact.Status, fact.Value, fact.EvidenceTitle, fact.EvidenceReference })
            .ToListAsync(cancellationToken);

        var verified = facts
            .Where(fact => fact.Status == InstitutionRegulatoryFactStatus.Verified &&
                           !string.IsNullOrWhiteSpace(fact.Value) &&
                           !string.IsNullOrWhiteSpace(fact.EvidenceTitle) &&
                           !string.IsNullOrWhiteSpace(fact.EvidenceReference))
            .Select(fact => fact.AttributeCode)
            .ToHashSet(StringComparer.Ordinal);

        var missing = InstitutionRegulatoryAttribute.Required
            .Where(attribute => !verified.Contains(attribute.Key))
            .Select(attribute => attribute.Value)
            .ToArray();

        return new InstitutionRegulatoryApplicability(missing.Length == 0, missing);
    }
}

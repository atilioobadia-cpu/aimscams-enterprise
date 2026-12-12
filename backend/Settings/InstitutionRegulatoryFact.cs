namespace Aimscams.Enterprise.Api.Settings;

public sealed class InstitutionRegulatoryFact
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string AttributeCode { get; set; } = "";
    public string Value { get; set; } = "";
    public string EvidenceTitle { get; set; } = "";
    public string EvidenceReference { get; set; } = "";
    public DateOnly? EffectiveFrom { get; set; }
    public string Status { get; set; } = InstitutionRegulatoryFactStatus.EvidenceSubmitted;
    public Guid SubmittedByUserId { get; set; }
    public DateTimeOffset SubmittedAt { get; set; }
    public Guid? VerifiedByUserId { get; set; }
    public DateTimeOffset? VerifiedAt { get; set; }
    public string? VerificationNote { get; set; }
    public Guid Version { get; set; } = Guid.NewGuid();
}

public static class InstitutionRegulatoryFactStatus
{
    public const string EvidenceSubmitted = "EvidenceSubmitted";
    public const string Verified = "Verified";
}

public static class InstitutionRegulatoryAttribute
{
    public const string Jurisdiction = "jurisdiction";
    public const string RegisteredName = "registered-name";
    public const string RegistrationNumber = "registration-number";
    public const string LegalForm = "legal-form";
    public const string LicenceType = "licence-type";
    public const string LicenceNumber = "licence-number";
    public const string RegulatoryTier = "regulatory-tier";
    public const string Supervisor = "supervisor";
    public const string AccountingFramework = "accounting-framework";
    public const string ApplicableCreditRules = "applicable-credit-rules";

    public static readonly IReadOnlyDictionary<string, string> Required =
        new Dictionary<string, string>(StringComparer.Ordinal)
        {
            [Jurisdiction] = "Jurisdiction",
            [RegisteredName] = "Registered institution name",
            [RegistrationNumber] = "Registration number",
            [LegalForm] = "Legal form",
            [LicenceType] = "Licence type",
            [LicenceNumber] = "Licence number",
            [RegulatoryTier] = "Regulatory tier",
            [Supervisor] = "Supervisor",
            [AccountingFramework] = "Accounting framework",
            [ApplicableCreditRules] = "Applicable loan rules and current supervisory directions"
        };
}

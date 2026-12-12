namespace Aimscams.Enterprise.Api.Settings;

public sealed class OrganisationSettings
{
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public string? Address { get; set; }
    public string? RegistrationNumber { get; set; }
    public string? LicenceNumber { get; set; }
    public string? TaxNumber { get; set; }
    public string? ModuleTypeName { get; set; }
    public string? Mode { get; set; }
    public int Stage { get; set; }
    public int KycStatus { get; set; }
    public string? WakandiId { get; set; }
    public string? Mpin { get; set; }
    public Guid? PreferredSavingProductId { get; set; }
}